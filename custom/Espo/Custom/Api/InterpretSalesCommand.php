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
    private const MODEL = 'cn:deepseek-v4.1-flash';
    private const ENDPOINT = 'http://host.docker.internal:7863/v1/chat/completions';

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

        $path = 'data/handan-deepseek.key';
        $key = is_readable($path) ? trim((string) file_get_contents($path)) : '';

        if ($key === '' || strlen($key) > 512 || preg_match('/[\x00-\x20\x7f]/', $key)) {
            return $this->error('DeepSeek 网关尚未配置 API 密钥。可以继续使用本地命令。');
        }

        $system = <<<'PROMPT'
你是销售意图解释器。只输出 JSON 对象 {"command":"单条命令"}，不要输出解释。你不执行操作，也不访问 CRM。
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
            'stream' => false,
            'max_tokens' => 1200,
        ];

        $curl = curl_init(self::ENDPOINT);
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
                401, 403 => 'DeepSeek 网关拒绝认证，请核对网关 API 密钥及模型权限。',
                402, 429 => 'API 额度或请求限制已触发，请稍后重试。',
                404 => '网关未找到接口或模型，请核对模型配置。',
                default => 'DeepSeek 网关暂不可用，可以使用本地命令。',
            });
        }

        $response = json_decode($result, true);
        $content = $response['choices'][0]['message']['content'] ?? null;
        $content = is_string($content) ? trim($content) : '';
        if (preg_match('/\A\x60{3}(?:json)?\s*(.*?)\s*\x60{3}\z/is', $content, $match)) {
            $content = $match[1];
        }
        $command = json_decode($content, true)['command'] ?? null;

        return is_string($command) && trim($command) !== '' && strlen($command) < 800
            ? ResponseComposer::json(['command' => $command, 'model' => self::MODEL])
            : $this->error('模型未返回受支持的操作，可改用示例中的本地命令。');
    }

    private function error(string $message): Response
    {
        return ResponseComposer::json(['error' => $message]);
    }
}
