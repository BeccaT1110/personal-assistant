// 个人助理应用 - 主逻辑

class PersonalAssistant {
    constructor() {
        this.tasks = [];
        this.loadTasks();
        this.init();
    }

    init() {
        this.updateDate();
        this.renderTasks();
        this.updateStats();
        this.setupEventListeners();
        setInterval(() => this.updateDate(), 60000);

        // 初始化数据管理器
        if (typeof DataManager !== 'undefined') {
            window.dataManager = new DataManager(this);
        }

        // 初始化AI服务
        if (typeof AIService !== 'undefined') {
            window.aiService = new AIService();
        }

        // 初始化通知服务
        if (typeof NotificationService !== 'undefined') {
            window.notificationService = new NotificationService(this);
        }

        // 初始化云同步服务
        if (typeof CloudSyncService !== 'undefined') {
            window.cloudSync = new CloudSyncService(this);
        }
    }

    // 更新日期显示
    updateDate() {
        const date = new Date();
        const options = { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' };
        const dateEl = document.getElementById('currentDate');
        if (dateEl) {
            dateEl.textContent = date.toLocaleDateString('zh-CN', options);
        }
    }

    // 设置事件监听
    setupEventListeners() {
        // 快速添加输入框回车事件
        const quickAddInput = document.getElementById('quickAddInput');
        if (quickAddInput) {
            quickAddInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.quickAddTask();
                }
            });
        }

        // 任务表单提交
        const taskForm = document.getElementById('taskForm');
        if (taskForm) {
            taskForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.addTaskFromForm();
            });
        }

        // 点击弹窗外部关闭
        const modal = document.getElementById('taskModal');
        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    this.closeTaskModal();
                }
            });
        }
    }

    // 从本地存储加载任务
    loadTasks() {
        const saved = localStorage.getItem('personalAssistantTasks');
        if (saved) {
            try {
                this.tasks = JSON.parse(saved);
            } catch (e) {
                console.error('加载任务失败:', e);
                this.tasks = [];
            }
        }
    }

    // 保存任务到本地存储
    saveTasks() {
        localStorage.setItem('personalAssistantTasks', JSON.stringify(this.tasks));
    }

    // 生成唯一ID
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    // 快速添加任务
    quickAddTask() {
        const input = document.getElementById('quickAddInput');
        const category = document.getElementById('quickAddCategory');
        const title = input.value.trim();

        if (!title) {
            alert('请输入任务标题');
            return;
        }

        const task = {
            id: this.generateId(),
            title: title,
            description: '',
            category: category.value,
            priority: 'medium',
            status: 'pending',
            deadline: null,
            createdAt: new Date().toISOString(),
            completedAt: null
        };

        this.tasks.unshift(task);
        this.saveTasks();
        this.renderTasks();
        this.updateStats();

        // 同步到云端
        if (window.cloudSync) {
            window.cloudSync.syncTask(task);
        }

        input.value = '';
        this.showNotification('任务已添加');
    }

    // 从表单添加任务
    addTaskFromForm() {
        const title = document.getElementById('taskTitle').value.trim();
        const desc = document.getElementById('taskDesc').value.trim();
        const category = document.getElementById('taskCategory').value;
        const priority = document.getElementById('taskPriority').value;
        const deadline = document.getElementById('taskDeadline').value;

        if (!title) {
            alert('请输入任务标题');
            return;
        }

        const task = {
            id: this.generateId(),
            title: title,
            description: desc,
            category: category,
            priority: priority,
            status: 'pending',
            deadline: deadline || null,
            createdAt: new Date().toISOString(),
            completedAt: null
        };

        this.tasks.unshift(task);
        this.saveTasks();
        this.renderTasks();
        this.updateStats();
        this.closeTaskModal();
        this.showNotification('任务已创建');

        // 同步到云端
        if (window.cloudSync) {
            window.cloudSync.syncTask(task);
        }

        // 重置表单
        document.getElementById('taskForm').reset();
    }

    // 切换任务完成状态
    toggleTask(id) {
        const task = this.tasks.find(t => t.id === id);
        if (task) {
            task.status = task.status === 'completed' ? 'pending' : 'completed';
            task.completedAt = task.status === 'completed' ? new Date().toISOString() : null;
            task.updated_at = new Date().toISOString(); // 添加更新时间
            this.saveTasks();
            this.renderTasks();
            this.updateStats();

            // 同步到云端
            if (window.cloudSync) {
                window.cloudSync.syncTask(task);
            }

            if (task.status === 'completed') {
                this.showNotification('任务已完成！');
            }
        }
    }

    // 删除任务
    async deleteTask(id) {
        if (confirm('确定要删除这个任务吗？')) {
            // 先从云端删除
            if (window.cloudSync) {
                try {
                    await window.cloudSync.deleteTask(id);
                } catch (error) {
                    console.error('删除云端任务失败:', error);
                }
            }

            this.tasks = this.tasks.filter(t => t.id !== id);
            this.saveTasks();
            this.renderTasks();
            this.updateStats();
            this.showNotification('任务已删除');
        }
    }

    // 渲染任务列表
    renderTasks() {
        const taskList = document.getElementById('taskList');
        if (!taskList) return;

        if (this.tasks.length === 0) {
            taskList.innerHTML = `
                <div class="text-center text-gray-400 py-12">
                    <i class="fa fa-inbox text-6xl mb-4"></i>
                    <p>暂无任务，开始添加你的第一个任务吧！</p>
                </div>
            `;
            return;
        }

        taskList.innerHTML = this.tasks.map(task => this.createTaskHTML(task)).join('');
    }

    // 创建单个任务的HTML
    createTaskHTML(task) {
        const isCompleted = task.status === 'completed';
        const priorityClass = `priority-${task.priority}`;
        const categoryIcon = task.category === 'work' ? 'fa-briefcase' : 'fa-heart';
        const categoryColor = task.category === 'work' ? 'text-blue-600' : 'text-pink-600';

        const deadlineHTML = task.deadline ? `
            <span class="text-xs text-gray-500">
                <i class="fa fa-clock-o mr-1"></i>${this.formatDeadline(task.deadline)}
            </span>
        ` : '';

        return `
            <div class="task-card bg-white rounded-xl p-4 shadow-sm border border-gray-100 ${priorityClass} ${isCompleted ? 'opacity-60' : ''}">
                <div class="flex items-start gap-3">
                    <input type="checkbox"
                           ${isCompleted ? 'checked' : ''}
                           onchange="app.toggleTask('${task.id}')"
                           class="mt-1 w-5 h-5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer">
                    <div class="flex-1 min-w-0">
                        <p class="font-medium text-gray-900 ${isCompleted ? 'line-through text-gray-500' : ''}">${this.escapeHtml(task.title)}</p>
                        ${task.description ? `<p class="text-sm text-gray-500 mt-1 ${isCompleted ? 'line-through' : ''}">${this.escapeHtml(task.description)}</p>` : ''}
                        <div class="flex flex-wrap items-center gap-2 mt-2">
                            <span class="text-xs ${categoryColor}">
                                <i class="fa ${categoryIcon} mr-1"></i>${task.category === 'work' ? '工作' : '生活'}
                            </span>
                            ${deadlineHTML}
                        </div>
                    </div>
                    <button onclick="app.deleteTask('${task.id}')" class="text-gray-400 hover:text-red-500 transition p-1">
                        <i class="fa fa-trash-o"></i>
                    </button>
                </div>
            </div>
        `;
    }

    // 更新统计数据
    updateStats() {
        const total = this.tasks.length;
        const completed = this.tasks.filter(t => t.status === 'completed').length;
        const pending = total - completed;
        const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

        // 更新统计卡片
        this.setElementText('statTotal', total);
        this.setElementText('statCompleted', completed);
        this.setElementText('statPending', pending);
        this.setElementText('statProgress', progress + '%');

        // 更新进度条
        const progressBar = document.getElementById('progressBar');
        const progressText = document.getElementById('progressText');
        if (progressBar) progressBar.style.width = progress + '%';
        if (progressText) progressText.textContent = progress + '%';

        // 更新分类统计
        const workCount = this.tasks.filter(t => t.category === 'work').length;
        const lifeCount = this.tasks.filter(t => t.category === 'life').length;
        this.setElementText('workCount', workCount);
        this.setElementText('lifeCount', lifeCount);

        // 更新AI建议
        this.updateAISuggestion(completed, pending, progress);
    }

    // 更新AI建议
    updateAISuggestion(completed, pending, progress) {
        const aiEl = document.getElementById('aiSuggestion');
        if (!aiEl) return;

        let message = '';
        if (this.tasks.length === 0) {
            message = '开始添加任务，我会帮你分析和优化时间安排。';
        } else if (progress === 100) {
            message = '🎉 太棒了！所有任务都已完成。休息一下吧！';
        } else if (progress >= 70) {
            message = `进度不错！已完成 ${progress}%，继续加油，还有 ${pending} 个任务待处理。`;
        } else if (pending >= 5) {
            message = `今天有 ${pending} 个待处理任务，建议优先处理高优先级的任务。`;
        } else {
            message = `当前完成率 ${progress}%，建议合理安排时间，保持专注。`;
        }

        aiEl.textContent = message;
    }

    // 格式化截止时间
    formatDeadline(dateString) {
        const date = new Date(dateString);
        const now = new Date();
        const diff = date - now;

        if (diff < 0) {
            return '已过期';
        } else if (diff < 3600000) {
            return Math.floor(diff / 60000) + '分钟后';
        } else if (diff < 86400000) {
            return Math.floor(diff / 3600000) + '小时后';
        } else {
            return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        }
    }

    // 设置元素文本（安全）
    setElementText(id, text) {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    }

    // HTML转义
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // 显示通知
    showNotification(message) {
        // 简单的通知实现
        console.log('通知:', message);
        // TODO: 实现更好的通知UI
    }

    // 打开任务弹窗
    openTaskModal() {
        const modal = document.getElementById('taskModal');
        if (modal) modal.classList.add('active');
    }

    // 关闭任务弹窗
    closeTaskModal() {
        const modal = document.getElementById('taskModal');
        if (modal) modal.classList.remove('active');
    }

    // AI任务拆解
    async aiDecompose() {
        // 检查AI服务是否配置
        if (!window.aiService || !window.aiService.isConfigured()) {
            alert('请先在设置中配置 Claude API 密钥\n\n获取密钥：https://console.anthropic.com/');
            return;
        }

        // 让用户输入要拆解的任务
        const taskTitle = prompt('请输入要拆解的任务标题：');
        if (!taskTitle || !taskTitle.trim()) return;

        const taskDesc = prompt('任务描述（可选）：') || '';

        try {
            // 显示加载提示
            const loadingDiv = document.createElement('div');
            loadingDiv.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50';
            loadingDiv.innerHTML = `
                <div class="bg-white rounded-2xl p-8 text-center">
                    <div class="animate-spin w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full mx-auto mb-4"></div>
                    <p class="text-gray-700">AI 正在分析任务...</p>
                </div>
            `;
            document.body.appendChild(loadingDiv);

            // 调用AI服务
            const result = await window.aiService.decomposeTask(taskTitle, taskDesc, 'work');

            document.body.removeChild(loadingDiv);

            // 显示结果
            if (result.rawResponse) {
                // 如果是原始文本响应
                alert('AI 分析结果：\n\n' + result.suggestions);
            } else {
                // 如果是结构化响应
                let message = `任务拆解完成！\n\n总预计耗时：${result.totalEstimatedTime}\n\n子任务：\n`;
                result.subtasks.forEach((subtask, index) => {
                    message += `${index + 1}. ${subtask.title}\n   预计：${subtask.estimatedTime} | 优先级：${subtask.priority}\n`;
                });

                if (result.resources.length > 0) {
                    message += `\n可能需要的资源：\n${result.resources.map(r => '• ' + r).join('\n')}\n`;
                }

                message += `\n建议：\n${result.suggestions}`;

                alert(message);

                // 询问是否创建子任务
                if (result.subtasks.length > 0 && confirm('是否要将这些子任务添加到任务列表？')) {
                    result.subtasks.forEach(subtask => {
                        const newTask = {
                            id: this.generateId(),
                            title: subtask.title,
                            description: `来自任务：${taskTitle}`,
                            category: 'work',
                            priority: subtask.priority === 'high' ? 'high' : subtask.priority === 'low' ? 'low' : 'medium',
                            status: 'pending',
                            deadline: null,
                            createdAt: new Date().toISOString(),
                            completedAt: null
                        };
                        this.tasks.unshift(newTask);
                    });
                    this.saveTasks();
                    this.renderTasks();
                    this.updateStats();
                    this.showNotification('子任务已添加');
                }
            }
        } catch (error) {
            alert('AI 拆解失败：' + error.message);
        }
    }

    // 获取AI智能建议
    async getAISuggestions() {
        if (!window.aiService || !window.aiService.isConfigured()) {
            return;
        }

        try {
            const result = await window.aiService.getSmartSuggestions(this.tasks);
            return result.suggestions;
        } catch (error) {
            console.error('AI建议失败:', error);
            return null;
        }
    }
}

// 打开/关闭弹窗的全局函数
function openTaskModal() {
    app.openTaskModal();
}

function closeTaskModal() {
    app.closeTaskModal();
}

function quickAddTask() {
    app.quickAddTask();
}

function aiDecompose() {
    app.aiDecompose();
}

// 初始化应用
let app;
document.addEventListener('DOMContentLoaded', () => {
    app = new PersonalAssistant();
});
