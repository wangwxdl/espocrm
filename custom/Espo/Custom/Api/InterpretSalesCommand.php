<?php

declare(strict_types=1);

namespace Espo\Custom\Api;

use Espo\Core\Api\Action;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\ResponseComposer;
use Espo\Core\Exceptions\Forbidden;
use Espo\Entities\User;

final class InterpretSalesCommand implements Action
{
    private const MODEL = 'nvidia/nemotron-3-ultra-550b-a55b:free';

    public function __construct(private User $user)
    {}

    public function process(Request $request): Response
    {
        if ($this->user->isPortal() || $this->user->isApi()) {
            throw new Forbidden();
        }

        $body = $request->getParsedBody();
        $prompt = trim(is_string($body->prompt ?? null) ? $body->prompt : '');

        if ($prompt === '' || strlen($prompt) > 1800 || ($body->publicOnly ?? false) !== true) {
            return $this->error('请输入不包含机密信息或个人数据的指令，并确认外发范围。');
        }

        if (preg_match('/[\w.+-]+@[\w.-]+\.[a-z]{2,}|\+?\d[\d -]{6,}\d/iu', $prompt)) {
            return $this->error('检测到疑似邮箱或电话号码，请改用占位符并在本地填写。');
        }

        $path = 'data/handan-openrouter.key';
        $key = is_readable($path) ? trim((string) file_get_contents($path)) : '';

        if (!preg_match('/^sk-or-[A-Za-z0-9_-]{10,200}$/D', $key)) {
            return $this->error('OpenRouter 尚未配置有效的 API 密钥。可以继续使用本地命令。');
        }

        $system = <<<'PROMPT'
你是销售意图解释器。调用 interpret_sales_command 返回单条命令。你不执行操作，也不访问 CRM。
允许命令：新增客户 名称；新增联系人 名称；查询客户 关键词；查询联系人 关键词；查询线索 关键词；查询商机 关键词；查询任务 关键词；查询会议 关键词；商机阶段图；销售看板。
新增命令可用分号添加字段：客户=名称（只适用联系人）；电话=值；邮箱=值。
原样保留输入里的 [[A]]、[[B]]、[[C]]、[[D]]。不要自行添加名称、关键词或联系方式。明确要求列出所有记录时才可以省略查询关键词。无法表达的筛选、日期、编辑、删除或通用聊天返回 {"command":""}。
PROMPT;
        $payload = [
            'model' => self::MODEL,
            'messages' => [
                ['role' => 'system', 'content' => $system],
                ['role' => 'user', 'content' => $prompt],
            ],
            'tools' => [[
                'type' => 'function',
                'function' => [
                    'name' => 'interpret_sales_command',
                    'description' => 'Return the permitted CRM command, or an empty command for unsupported requests.',
                    'parameters' => [
                        'type' => 'object',
                        'properties' => ['command' => ['type' => 'string']],
                        'required' => ['command'],
                        'additionalProperties' => false,
                    ],
                ],
            ]],
            'tool_choice' => ['type' => 'function', 'function' => ['name' => 'interpret_sales_command']],
            'max_tokens' => 700,
            'temperature' => 0,
            'provider' => ['allow_fallbacks' => false],
        ];

        $curl = curl_init('https://openrouter.ai/api/v1/chat/completions');
        curl_setopt_array($curl, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 8,
            CURLOPT_TIMEOUT => 45,
            CURLOPT_POSTFIELDS => json_encode($payload, JSON_THROW_ON_ERROR),
            CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Authorization: Bearer ' . $key],
        ]);
        $result = curl_exec($curl);
        $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);

        if (!is_string($result) || $status < 200 || $status >= 300) {
            return $this->error(match ($status) {
                401, 403 => 'OpenRouter 密钥无效或未获得模型访问权限。',
                402, 429 => '免费额度或模型请求限制已触发，请稍后重试。',
                default => '免费模型暂不可用，可以使用本地命令。',
            });
        }

        $response = json_decode($result, true);
        $function = $response['choices'][0]['message']['tool_calls'][0]['function'] ?? [];
        $args = $function['arguments'] ?? null;
        $command = ($function['name'] ?? null) === 'interpret_sales_command' && is_string($args)
            ? (json_decode($args, true)['command'] ?? null)
            : null;

        return is_string($command) && trim($command) !== '' && strlen($command) < 800
            ? ResponseComposer::json(['command' => $command, 'model' => self::MODEL])
            : $this->error('模型未返回受支持的操作，可改用示例中的本地命令。');
    }

    private function error(string $message): Response
    {
        return ResponseComposer::json(['error' => $message]);
    }
}
