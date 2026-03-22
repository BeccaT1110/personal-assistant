// AI服务 - Claude API集成

class AIService {
    constructor() {
        this.apiKey = localStorage.getItem('claude_api_key') || '';
        this.apiUrl = 'https://api.anthropic.com/v1/messages';
        this.model = 'claude-3-5-sonnet-20241022';
    }

    // 设置API密钥
    setApiKey(key) {
        this.apiKey = key.trim();
        localStorage.setItem('claude_api_key', this.apiKey);
    }

    // 检查API密钥是否已配置
    isConfigured() {
        return !!this.apiKey;
    }

    // 调用Claude API
    async callAPI(messages, maxTokens = 1000) {
        if (!this.isConfigured()) {
            throw new Error('请先在设置中配置 Claude API 密钥');
        }

        try {
            const response = await fetch(this.apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-api-key': this.apiKey,
                    'anthropic-version': '2023-06-01',
                    'anthropic-dangerous-direct-browser-access': 'true'
                },
                body: JSON.stringify({
                    model: this.model,
                    max_tokens: maxTokens,
                    messages: messages,
                    system: "你是Rebecca的个人助理AI助手。你的任务是帮助她管理工作和生活任务，提供智能建议和分析。请用简洁、友好的语气回复，使用中文。"
                })
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error?.message || 'API调用失败');
            }

            const data = await response.json();
            return data.content[0].text;
        } catch (error) {
            throw new Error(`AI服务错误: ${error.message}`);
        }
    }

    // 任务拆解
    async decomposeTask(taskTitle, taskDesc = '', category = 'work') {
        const categoryText = category === 'work' ? '工作' : '生活';
        const prompt = `请帮我将以下${categoryText}任务拆解成具体的子任务：

任务标题：${taskTitle}
任务描述：${taskDesc || '无'}

请按以下要求拆解：
1. 将任务拆解成3-8个具体的、可执行的子任务
2. 每个子任务应该有明确的行动目标
3. 按照逻辑顺序排列子任务
4. 识别可能需要的资源或依赖
5. 估算整个任务的预计耗时

请以JSON格式返回，格式如下：
{
  "subtasks": [
    {"title": "子任务标题", "estimatedTime": "预计耗时（如：30分钟）", "priority": "high/medium/low"}
  ],
  "totalEstimatedTime": "总预计耗时",
  "resources": ["可能需要的资源1", "资源2"],
  "suggestions": "执行建议"
}`;

        try {
            const response = await this.callAPI([
                { role: 'user', content: prompt }
            ], 2000);

            // 尝试解析JSON响应
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            } else {
                // 如果无法解析JSON，返回文本格式
                return {
                    subtasks: [],
                    totalEstimatedTime: '待估算',
                    resources: [],
                    suggestions: response,
                    rawResponse: true
                };
            }
        } catch (error) {
            throw error;
        }
    }

    // 智能优先级建议
    async suggestPriority(tasks) {
        if (tasks.length === 0) {
            return { suggestions: '暂无任务需要分析' };
        }

        const taskList = tasks.map(t => `- ${t.title} (${t.category === 'work' ? '工作' : '生活'}, ${t.status === 'completed' ? '已完成' : '未完成'})`).join('\n');

        const prompt = `基于以下任务列表，请提供优先级建议：

${taskList}

请分析：
1. 哪些任务应该优先处理？为什么？
2. 是否有任务可以合并或重新排序？
3. 今天最应该完成的3个任务是什么？

请用简洁的中文回复，直接给出建议。`;

        try {
            const response = await this.callAPI([
                { role: 'user', content: prompt }
            ]);

            return {
                suggestions: response
            };
        } catch (error) {
            throw error;
        }
    }

    // 生成日报
    async generateDailyReport(tasks, date = new Date()) {
        const dateStr = date.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
        const completedTasks = tasks.filter(t => t.status === 'completed');
        const pendingTasks = tasks.filter(t => t.status !== 'completed');

        const taskSummary = {
            total: tasks.length,
            completed: completedTasks.length,
            pending: pendingTasks.length,
            work: tasks.filter(t => t.category === 'work').length,
            life: tasks.filter(t => t.category === 'life').length
        };

        const completedList = completedTasks.map(t => `- ${t.title}`).join('\n');
        const pendingList = pendingTasks.slice(0, 5).map(t => `- ${t.title}`).join('\n');

        const prompt = `请生成${dateStr}的工作日报：

## 今日数据
- 总任务数：${taskSummary.total}
- 已完成：${taskSummary.completed}
- 待处理：${taskSummary.pending}
- 工作任务：${taskSummary.work}
- 生活任务：${taskSummary.life}

## 已完成任务
${completedList || '无'}

## 待处理任务（主要）
${pendingList || '无'}

请生成一份简洁的日报，包括：
1. 今日总结（2-3句话）
2. 主要成就
3. 明日计划建议

用中文回复，保持专业但友好的语气。`;

        try {
            const response = await this.callAPI([
                { role: 'user', content: prompt }
            ], 1500);

            return {
                date: dateStr,
                summary: response,
                stats: taskSummary
            };
        } catch (error) {
            throw error;
        }
    }

    // 生成周报
    async generateWeeklyReport(tasks, weekStart, weekEnd) {
        const startStr = weekStart.toLocaleDateString('zh-CN');
        const endStr = weekEnd.toLocaleDateString('zh-CN');

        const completedTasks = tasks.filter(t => t.status === 'completed');
        const pendingTasks = tasks.filter(t => t.status !== 'completed');
        const workTasks = tasks.filter(t => t.category === 'work');
        const lifeTasks = tasks.filter(t => t.category === 'life');

        const prompt = `请生成周报（${startStr} - ${endStr}）：

## 本周数据
- 总任务数：${tasks.length}
- 已完成：${completedTasks.length}
- 完成率：${tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 0}%
- 工作任务：${workTasks.length}
- 生活任务：${lifeTasks.length}

## 本周完成的任务
${completedTasks.slice(0, 10).map(t => `- ${t.title}`).join('\n') || '无'}

## 未完成的任务
${pendingTasks.slice(0, 10).map(t => `- ${t.title}`).join('\n') || '无'}

请生成一份简洁的周报，包括：
1. 本周总结（3-4句话）
2. 主要成就和亮点
3. 遇到的挑战
4. 下周计划建议

用中文回复，保持专业但友好的语气。`;

        try {
            const response = await this.callAPI([
                { role: 'user', content: prompt }
            ], 2000);

            return {
                weekStart: startStr,
                weekEnd: endStr,
                summary: response,
                stats: {
                    total: tasks.length,
                    completed: completedTasks.length,
                    completionRate: tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 0
                }
            };
        } catch (error) {
            throw error;
        }
    }

    // 智能任务建议
    async getSmartSuggestions(tasks) {
        const pendingTasks = tasks.filter(t => t.status !== 'completed');
        const todayTasks = tasks.filter(t => {
            if (!t.deadline) return false;
            const deadline = new Date(t.deadline);
            const today = new Date();
            return deadline.toDateString() === today.toDateString();
        });

        const overdueTasks = tasks.filter(t => {
            if (!t.deadline || t.status === 'completed') return false;
            return new Date(t.deadline) < new Date();
        });

        const prompt = `基于当前任务状态，提供智能建议：

- 待处理任务：${pendingTasks.length}个
- 今日任务：${todayTasks.length}个
- 逾期任务：${overdueTasks.length}个

${overdueTasks.length > 0 ? `\n逾期任务：\n${overdueTasks.map(t => `- ${t.title}`).join('\n')}` : ''}

${todayTasks.length > 0 ? `\n今日任务：\n${todayTasks.map(t => `- ${t.title}`).join('\n')}` : ''}

请提供：
1. 今日最应该优先处理的任务（考虑紧急性和重要性）
2. 时间管理建议
3. 是否需要调整任务优先级

用简洁的中文回复。`;

        try {
            const response = await this.callAPI([
                { role: 'user', content: prompt }
            ]);

            return {
                suggestions: response
            };
        } catch (error) {
            throw error;
        }
    }

    // 清除API密钥
    clearApiKey() {
        this.apiKey = '';
        localStorage.removeItem('claude_api_key');
    }
}
