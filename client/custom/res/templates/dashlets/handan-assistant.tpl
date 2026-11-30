<p><a href="#HandanHarness">打开销售 AI Harness</a></p>
<form data-role="assistant-form">
    <label>告诉我你想做什么<textarea class="form-control" rows="2" maxlength="600" name="message" placeholder="例如：查询联系人 张三" required></textarea></label>
    <div class="btn-group">
        <button class="btn btn-primary" type="submit">发送</button>
        <button class="btn btn-default" type="button" data-role="confirm" hidden>确认写入</button>
        <button class="btn btn-default" type="button" data-role="export" hidden>下载报告</button>
    </div>
</form>
<details style="margin-top: 12px">
    <summary>试试这些问法</summary>
    <p>新增客户 河北某公司</p>
    <p>新增联系人 张三；客户=河北某公司；电话=0310-1234567；邮箱=sales@example.com</p>
    <p>查询客户 河北　｜　查询联系人 张三　｜　查询线索 永年</p>
    <p>商机阶段图　｜　销售看板</p>
</details>
<div data-role="answer" aria-live="polite" style="margin-top: 12px"></div>
<div data-role="chart"></div>
