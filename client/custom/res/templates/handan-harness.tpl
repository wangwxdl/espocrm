<style>
.handan-harness {max-width: 1240px; margin: 0 auto 30px}
.handan-harness label {display: block; margin-bottom: 9px}
.handan-harness .harness-header {display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px}
.handan-harness .harness-grid {display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 16px}
.handan-harness .harness-slots {display: grid; grid-template-columns: 1fr 1fr; gap: 8px}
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
                            <option value="local">本地命令</option>
                            <option value="cloud">云 AI · NVIDIA Nemotron 3 Ultra Free</option>
                        </select>
                    </label>
                    <label>销售指令
                        <textarea class="form-control" rows="4" maxlength="600" name="message" placeholder="例如：查询客户 河北" required></textarea>
                    </label>
                    <section data-role="cloud-controls" hidden>
                        <p>云 AI 只解析此处的指令。人名、企业秘密和联系方式请用占位符代替，在下面本地填写。</p>
                        <div class="harness-slots">
                            <label>[[A]]<input class="form-control" name="slotA" maxlength="150" autocomplete="off"></label>
                            <label>[[B]]<input class="form-control" name="slotB" maxlength="150" autocomplete="off"></label>
                            <label>[[C]]<input class="form-control" name="slotC" maxlength="150" autocomplete="off"></label>
                            <label>[[D]]<input class="form-control" name="slotD" maxlength="150" autocomplete="off"></label>
                        </div>
                        <label><input type="checkbox" name="publicOnly"> 我确认仅发送非机密且不含个人数据的指令到 OpenRouter</label>
                    </section>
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
                    <p>云 AI：我想查一下名为 [[A]] 的客户。把客户名填在 [[A]]。</p>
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
