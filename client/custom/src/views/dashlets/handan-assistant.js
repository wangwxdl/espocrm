define('custom:views/dashlets/handan-assistant', ['views/dashlets/abstract/base'], function (Base) {
    const scopes = {'客户': 'Account', '联系人': 'Contact', '线索': 'Lead', '商机': 'Opportunity', '任务': 'Task', '会议': 'Meeting'};
    const dashboardScopes = ['Account', 'Contact', 'Lead', 'Opportunity', 'Task', 'Meeting'];
    const scopeLabels = Object.fromEntries(Object.entries(scopes).map(([label, scope]) => [scope, label]));

    function parse(message) {
        const input = message.trim();
        const create = /^(?:帮我)?(?:新增|添加|录入)(客户|联系人)\s*[:：]?\s*(.+)$/u.exec(input);
        if (create) {
            const [name, ...entries] = create[2].split(/[；;]/u).map(value => value.trim());
            if (!name || name.length > 150) throw new Error('请输入有效的名称。');
            const values = {};
            for (const entry of entries.filter(Boolean)) {
                const pair = /^(客户|电话|邮箱)\s*[=：:]\s*(.+)$/u.exec(entry);
                if (!pair || values[pair[1]] || pair[2].length > 150) throw new Error('可选项使用 客户=名称；电话=号码；邮箱=地址。');
                values[pair[1]] = pair[2].trim();
            }
            if (create[1] === '客户' && values['客户']) throw new Error('关联客户仅用于新增联系人。');
            return {action: 'create', scope: scopes[create[1]], name, values};
        }
        const query = /^(?:帮我)?(?:查询|查找|搜索)(客户|联系人|线索|商机|任务|会议)\s*[:：]?\s*(.*)$/u.exec(input);
        if (query) return {action: 'query', scope: scopes[query[1]], keyword: query[2]};
        if (/^(?:生成)?商机阶段图$/u.test(input)) return {action:'chart'};
        if (/^(?:生成)?销售(?:BI)?看板$/iu.test(input)) return {action:'dashboard'};
        throw new Error('暂不支持这句问法。请展开「试试这些问法」查看示例。');
    }

    return Base.extend({
        name: 'HandanAssistant',
        template: 'custom:dashlets/handan-assistant',

        afterRender: function () {
            Base.prototype.afterRender?.call(this);
            const root = this.$el.get(0);
            const form = root.querySelector('[data-role=assistant-form]');
            const answer = root.querySelector('[data-role=answer]');
            const chart = root.querySelector('[data-role=chart]');
            const confirm = root.querySelector('[data-role=confirm]');
            const exportButton = root.querySelector('[data-role=export]');
            const send = form.querySelector('[type=submit]');
            const mode = form.elements.namedItem('mode');
            const approval = form.elements.namedItem('publicOnly');
            const execution = root.querySelector('[data-role=execution]');
            const setExecution = text => { if (execution) execution.textContent = text; };
            let pending = null;
            let report = null;

            if (mode) {
                mode.addEventListener('change', () => {
                    root.querySelector('[data-role=cloud-controls]').hidden = mode.value !== 'cloud';
                    form.elements.namedItem('message').placeholder = mode.value === 'cloud'
                        ? '例如：我想核对名为 [[A]] 的客户是否已录入'
                        : '例如：查询客户 河北';
                    approval.checked = false;
                });
                form.elements.namedItem('message').addEventListener('input', () => { approval.checked = false; });
            }

            const setAnswer = (title, lines = [], bars = []) => {
                const heading = document.createElement('strong');
                heading.textContent = title;
                const list = document.createElement('ul');
                for (const line of lines) {
                    const item = document.createElement('li');
                    item.textContent = line;
                    list.append(item);
                }
                answer.replaceChildren(heading, list);
                chart.replaceChildren();
                const max = Math.max(1, ...bars.map(bar => bar.count));
                for (const bar of bars) {
                    const row = document.createElement('div');
                    const label = document.createElement('span');
                    label.textContent = bar.label + '　' + bar.count;
                    const meter = document.createElement('progress');
                    meter.max = max;
                    meter.value = bar.count;
                    meter.setAttribute('aria-label', bar.label);
                    row.append(label, meter);
                    chart.append(row);
                }
            };

            const visibleReport = (title, lines, bars = []) => {
                setAnswer(title, lines, bars);
                report = {title, lines, bars};
                exportButton.hidden = !this.canExport();
            };

            form.addEventListener('submit', async event => {
                event.preventDefault();
                pending = null; report = null; confirm.hidden = true; exportButton.hidden = true;
                send.disabled = true;
                setAnswer('正在处理…');
                try {
                    const input = form.elements.namedItem('message').value;
                    let normalized = input;
                    if (mode?.value === 'cloud') {
                        if (!approval.checked) throw new Error('请先确认云端只会收到非敏感指令。');
                        const placeholders = [...new Set(input.match(/\[\[[A-D]\]\]/gu) || [])];
                        const slots = new Map();
                        for (const placeholder of placeholders) {
                            const value = form.elements.namedItem('slot' + placeholder[2]).value.trim();
                            if (!value || /[;\r\n；]/u.test(value) || /\[\[/u.test(value)) {
                                throw new Error('请填写占位符的本地值，且勿包含分号、换行或嵌套占位符。');
                            }
                            slots.set(placeholder, value);
                        }
                        setExecution('正在请求 API 模型解释指令…');
                        const result = await Espo.Ajax.postRequest('HandanHarness/interpret', {prompt:input, publicOnly:true});
                        if (result.error) throw new Error(result.error);
                        if (typeof result.command !== 'string') throw new Error('模型返回的指令无效。');
                        const outputSlots = new Set(result.command.match(/\[\[[A-D]\]\]/gu) || []);
                        if (outputSlots.size !== slots.size || [...outputSlots].some(key => !slots.has(key))) {
                            throw new Error('模型未正确保留所有占位符，请调整问法后重试。');
                        }
                        setExecution('云 AI 解析：' + result.command);
                        normalized = result.command.replace(/\[\[[A-D]\]\]/gu, placeholder => slots.get(placeholder));
                    } else {
                        setExecution('本地命令 · 由当前账号执行');
                    }
                    const command = parse(normalized);
                    if (command.action === 'create') {
                        pending = await this.draft(command);
                        confirm.hidden = false;
                        setAnswer('请核对后确认录入', Object.entries(pending.preview).map(([key, value]) => key + '：' + value));
                    } else if (command.action === 'query') {
                        const result = await this.list(command.scope, command.keyword, 'id,name');
                        const rows = result.list.map(record => record.name || '未命名');
                        setAnswer(scopeLabels[command.scope] + '查询（最多显示 20 条）', rows.length ? rows : ['没有符合条件的可见记录。']);
                    } else if (command.action === 'dashboard') {
                        const readable = dashboardScopes.filter(scope => this.getAcl().checkScope(scope, 'read'));
                        const bars = await Promise.all(readable.map(async scope => ({
                            label: scopeLabels[scope],
                            count: await this.visibleCount(scope),
                        })));
                        visibleReport('销售看板', bars.length ? [] : ['当前账号没有可查询的销售模块。'], bars);
                    } else {
                        const bars = await this.opportunityStages();
                        visibleReport('商机阶段图', bars.length ? [] : ['没有可用的商机阶段统计。'], bars);
                    }
                } catch (error) {
                    setAnswer(error instanceof Error ? error.message : '操作未完成。请核对账号权限、记录或数据格式。');
                } finally {
                    send.disabled = false;
                }
            });
            confirm.addEventListener('click', async () => {
                if (!pending) return;
                const draft = pending;
                pending = null;
                confirm.hidden = true; send.disabled = true;
                try {
                    const saved = await Espo.Ajax.postRequest(draft.scope, draft.fields);
                    setAnswer('已创建' + scopeLabels[draft.scope], [saved.name || draft.preview['名称']]);
                } catch {
                    setAnswer('保存未完成。请检查字段权限、必填项或重复记录。');
                } finally {
                    send.disabled = false;
                }
            });
            exportButton.addEventListener('click', () => {
                if (report && this.canExport()) this.downloadReport(report);
            });
        },

        list: async function (scope, textFilter = '', select = 'id', maxSize = 20, offset = 0) {
            if (!this.getAcl().checkScope(scope, 'read')) throw new Error('当前账号没有读取该模块的权限。');
            const params = {maxSize, offset, select, sortBy:'id', asc:true};
            if (textFilter) params.textFilter = textFilter;
            return Espo.Ajax.getRequest(scope, params);
        },

        visibleCount: async function (scope) {
            const first = await this.list(scope, '', 'id', 1);
            if (!Number.isInteger(first.total) || first.total < 0) throw new Error('当前服务器没有返回完整记录数。');
            return first.total;
        },

        draft: async function ({scope, name, values}) {
            if (!this.getAcl().checkScope(scope, 'create')) throw new Error('当前账号没有新建该记录的权限。');
            const fields = scope === 'Account' ? {name} : {lastName:name};
            const preview = {'类型':scopeLabels[scope], '名称':name};
            if (values['电话']) { fields.phoneNumber = values['电话']; preview['电话'] = fields.phoneNumber; }
            if (values['邮箱']) { fields.emailAddress = values['邮箱']; preview['邮箱'] = fields.emailAddress; }
            if (values['客户']) {
                const result = await this.list('Account', values['客户'], 'id,name');
                const exact = result.list.filter(record => record.name === values['客户']);
                if (exact.length !== 1 || result.total < 0 || result.total > result.list.length) {
                    throw new Error('无法唯一匹配可见客户，请先查询并填写完整客户名称。');
                }
                fields.accountId = exact[0].id;
                preview['关联客户'] = exact[0].name;
            }
            return {scope, fields, preview};
        },

        opportunityStages: async function () {
            const counts = new Map();
            for (let offset = 0; offset < 5000; offset += 100) {
                const page = await this.list('Opportunity', '', 'id,stage', 100, offset);
                for (const item of page.list) {
                    if (typeof item.stage !== 'string') throw new Error('当前账号不可查看商机阶段，或记录未设置阶段。');
                    counts.set(item.stage, (counts.get(item.stage) || 0) + 1);
                }
                if (page.list.length < 100 || (page.total >= 0 && offset + page.list.length >= page.total)) {
                    return Array.from(counts, ([stage, count]) => ({
                        label: this.getLanguage().translateOption(stage, 'stage', 'Opportunity'),
                        count,
                    }));
                }
            }
            throw new Error('当前商机数量超过统计上限。请在原生商机列表中缩小范围后查看。');
        },

        canExport: function () {
            return this.getUser().isAdmin() ||
                (!this.getConfig().get('exportDisabled') && this.getAcl().getPermissionLevel('exportPermission') !== 'no');
        },

        downloadReport: function ({title, lines, bars}) {
            const documentCopy = document.implementation.createHTMLDocument(title);
            const meta = documentCopy.createElement('meta'); meta.charset = 'utf-8'; documentCopy.head.prepend(meta);
            const heading = documentCopy.createElement('h1'); heading.textContent = title;
            documentCopy.body.append(heading);
            for (const value of [...lines, ...bars.map(bar => bar.label + '：' + bar.count)]) {
                const paragraph = documentCopy.createElement('p');
                paragraph.textContent = value;
                documentCopy.body.append(paragraph);
            }
            const url = URL.createObjectURL(new Blob(['<!doctype html>', documentCopy.documentElement.outerHTML], {type:'text/html;charset=utf-8'}));
            const link = document.createElement('a'); link.href = url; link.download = title + '.html'; link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        },
    });
});
