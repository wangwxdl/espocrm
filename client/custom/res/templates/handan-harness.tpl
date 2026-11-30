<style>
.handan-harness {max-width: 1240px; margin: 0 auto 30px}
.handan-harness label {display: block; margin-bottom: 9px}
.handan-harness .harness-header {display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px}
.handan-harness .harness-grid {display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 16px}
.handan-harness progress {display: block; width: 100%; margin-bottom: 8px}
.handan-harness [data-role=answer] {overflow-wrap: anywhere}
@media (max-width: 850px) {.handan-harness .harness-grid {grid-template-columns: 1fr}}
</style>
<main class="handan-harness">
    <header class="harness-header">
        <h2>销售 AI Harness</h2>
        <a href="#">返回 EspoCRM 首页</a>
    </header>
    <div class="harness-grid">
        <section class="panel panel-default">
            <div class="panel-heading"><h3 class="panel-title">对话与操作</h3></div>
            <div class="panel-body">
                <form data-role="assistant-form">
                    <label>处理方式
                        <select class="form-control" name="mode">
                            <option value="cloud">API 模型 · DeepSeek V4.1 Flash</option>
                            <option value="local">本地命令</option>
                        </select>
                    </label>
                    <label>销售指令
                        <textarea class="form-control" rows="4" maxlength="600" name="message" placeholder="例如：帮我查一下河北某公司的客户档案" required></textarea>
                    </label>
                    <p class="text-muted" data-role="cloud-controls">所输入的指令会发给已配置的 DeepSeek 网关。查询结果由 EspoCRM 在本机获取和显示。</p>
                    <div class="btn-group">
                        <button class="btn btn-primary" type="submit">发送</button>
                        <button class="btn btn-default" type="button" data-role="confirm" hidden>确认写入</button>
                        <button class="btn btn-default" type="button" data-role="export" hidden>下载报告</button>
                    </div>
                </form>
                <details style="margin-top: 12px">
                    <summary>操作示例</summary>
                    <p>本地：新增客户 河北某公司</p>
                    <p>本地：新增联系人 张三；客户=河北某公司；电话=0310-1234567</p>
                    <p>API 模型：帮我查一下河北某公司的客户档案。</p>
                    <p>云 AI：帮我把所有商机按销售阶段画成图。</p>
                    <p>本地：查询联系人 张三　｜　商机阶段图　｜　销售看板</p>
                </details>
            </div>
        </section>
        <section class="panel panel-default">
            <div class="panel-heading"><h3 class="panel-title">执行预览与结果</h3></div>
            <div class="panel-body">
                <p class="text-muted" data-role="execution" aria-live="polite">等待指令。查询和写入按当前 EspoCRM 账号的权限执行。</p>
                <div data-role="answer" aria-live="polite"></div>
                <div data-role="chart"></div>
            </div>
        </section>
    </div>
</main>
