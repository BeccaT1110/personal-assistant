// 周视图日历功能

class WeeklyCalendar {
    constructor(app) {
        this.app = app;
        this.currentWeek = new Date();
        this.weekDays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
        this.init();
    }

    init() {
        this.renderWeek();
        this.setupDragAndDrop();
    }

    // 获取本周的日期范围
    getWeekRange(date) {
        const d = new Date(date);
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(d.setDate(diff));
        const sunday = new Date(d.setDate(diff + 6));

        return {
            start: new Date(monday),
            end: new Date(sunday)
        };
    }

    // 获取一周的所有日期
    getWeekDates(date) {
        const week = [];
        const d = new Date(date);
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);

        for (let i = 0; i < 7; i++) {
            const current = new Date(d.setDate(diff + i));
            week.push(new Date(current));
        }

        return week;
    }

    // 格式化日期
    formatDate(date) {
        return date.toISOString().split('T')[0];
    }

    // 检查是否是今天
    isToday(date) {
        const today = new Date();
        return date.toDateString() === today.toDateString();
    }

    // 切换周
    changeWeek(offset) {
        const newDate = new Date(this.currentWeek);
        newDate.setDate(newDate.getDate() + (offset * 7));
        this.currentWeek = newDate;
        this.renderWeek();
    }

    // 跳转到今天
    goToToday() {
        this.currentWeek = new Date();
        this.renderWeek();
    }

    // 渲染周视图
    renderWeek() {
        this.updateWeekRange();
        this.renderCalendar();
        this.renderWorkload();
        this.updateStats();
    }

    // 更新周范围显示
    updateWeekRange() {
        const range = this.getWeekRange(this.currentWeek);
        const options = { month: 'long', day: 'numeric' };
        const rangeText = `${range.start.toLocaleDateString('zh-CN', options)} - ${range.end.toLocaleDateString('zh-CN', options)}, ${range.end.getFullYear()}年`;

        const rangeEl = document.getElementById('weekRange');
        if (rangeEl) {
            rangeEl.textContent = rangeText;
        }
    }

    // 渲染日历
    renderCalendar() {
        const container = document.getElementById('weekCalendar');
        if (!container) return;

        const weekDates = this.getWeekDates(this.currentWeek);

        container.innerHTML = weekDates.map((date, index) => {
            const dateStr = this.formatDate(date);
            const isToday = this.isToday(date);
            const dayTasks = this.getTasksForDate(date);
            const completedCount = dayTasks.filter(t => t.status === 'completed').length;

            return `
                <div class="day-column rounded-xl p-4 ${isToday ? 'bg-indigo-50 border-2 border-indigo-300' : 'bg-gray-50'}"
                     data-date="${dateStr}"
                     ondragover="handleDragOver(event)"
                     ondrop="handleDrop(event, '${dateStr}')"
                     ondragleave="handleDragLeave(event)">
                    <div class="flex items-center justify-between mb-3">
                        <div class="${isToday ? 'today-marker px-3 py-1 rounded-lg' : ''}">
                            <div class="font-bold text-gray-900">${this.weekDays[index]}</div>
                            <div class="text-2xl font-bold ${isToday ? 'text-white' : 'text-gray-700'}">${date.getDate()}</div>
                        </div>
                        <div class="text-right">
                            <div class="text-xs text-gray-500">${dayTasks.length}个</div>
                            <div class="text-xs text-green-500">${completedCount}✓</div>
                        </div>
                    </div>
                    <div class="space-y-2 overflow-y-auto" style="max-height: 350px;">
                        ${dayTasks.map(task => this.createTaskHTML(task, dateStr)).join('')}
                    </div>
                </div>
            `;
        }).join('');
    }

    // 获取指定日期的任务
    getTasksForDate(date) {
        const dateStr = this.formatDate(date);
        return this.app.tasks.filter(task => {
            if (!task.deadline) return false;
            const taskDate = new Date(task.deadline);
            return this.formatDate(taskDate) === dateStr;
        });
    }

    // 创建任务HTML
    createTaskHTML(task, dateStr) {
        const isCompleted = task.status === 'completed';
        const priorityClass = `priority-${task.priority}`;
        const categoryIcon = task.category === 'work' ? 'fa-briefcase' : 'fa-heart';
        const categoryColor = task.category === 'work' ? 'text-blue-500' : 'text-pink-500';

        return `
            <div class="task-item bg-white rounded-lg p-3 shadow-sm border border-gray-100 ${priorityClass} ${isCompleted ? 'opacity-60' : ''}"
                 draggable="true"
                 ondragstart="handleDragStart(event, '${task.id}')"
                 ondragend="handleDragEnd(event)"
                 onclick="showTaskDetail('${task.id}')">
                <div class="flex items-start gap-2">
                    <div class="flex-1 min-w-0">
                        <p class="font-medium text-gray-900 text-sm ${isCompleted ? 'line-through' : ''} truncate">
                            ${this.escapeHtml(task.title)}
                        </p>
                        <div class="flex items-center gap-2 mt-1">
                            <i class="fa ${categoryIcon} ${categoryColor} text-xs"></i>
                            <span class="text-xs text-gray-500">
                                ${task.deadline ? new Date(task.deadline).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : ''}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    // 渲染工作负载
    renderWorkload() {
        const container = document.getElementById('workloadChart');
        if (!container) return;

        const weekDates = this.getWeekDates(this.currentWeek);
        const maxTasks = Math.max(...weekDates.map(date => this.getTasksForDate(date).length), 1);

        container.innerHTML = weekDates.map((date, index) => {
            const tasks = this.getTasksForDate(date);
            const workTasks = tasks.filter(t => t.category === 'work').length;
            const lifeTasks = tasks.filter(t => t.category === 'life').length;
            const percentage = (tasks.length / maxTasks) * 100;

            return `
                <div class="text-center">
                    <div class="text-xs text-gray-600 mb-2">${this.weekDays[index]}</div>
                    <div class="bg-gray-100 rounded-full overflow-hidden mb-2" style="height: 100px;">
                        <div class="workload-bar rounded-full" style="width: ${percentage}%; height: ${(tasks.length / maxTasks) * 100}%;"></div>
                    </div>
                    <div class="text-xs font-bold text-gray-700">${tasks.length}个</div>
                    <div class="flex justify-center gap-1 mt-1">
                        <span class="text-xs text-blue-500">${workTasks}</span>
                        <span class="text-xs text-pink-500">${lifeTasks}</span>
                    </div>
                </div>
            `;
        }).join('');
    }

    // 更新统计数据
    updateStats() {
        const weekDates = this.getWeekDates(this.currentWeek);
        const weekTasks = weekDates.flatMap(date => this.getTasksForDate(date));
        const uniqueTasks = Array.from(new Map(weekTasks.map(t => [t.id, t])).values());

        const total = uniqueTasks.length;
        const completed = uniqueTasks.filter(t => t.status === 'completed').length;
        const work = uniqueTasks.filter(t => t.category === 'work').length;
        const life = uniqueTasks.filter(t => t.category === 'life').length;

        this.setElementText('statTotal', total);
        this.setElementText('statCompleted', completed);
        this.setElementText('statWork', work);
        this.setElementText('statLife', life);
        this.setElementText('weekTotal', total);
    }

    // 设置元素文本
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

    // 设置拖拽功能
    setupDragAndDrop() {
        // 已在HTML中设置事件处理器
    }
}

// 拖拽事件处理
let draggedTaskId = null;

function handleDragStart(event, taskId) {
    draggedTaskId = taskId;
    event.target.classList.add('dragging');
    event.dataTransfer.effectAllowed = 'move';
}

function handleDragEnd(event) {
    event.target.classList.remove('dragging');
    document.querySelectorAll('.task-item').forEach(el => {
        el.classList.remove('drag-over');
    });
}

function handleDragOver(event) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    event.currentTarget.classList.add('drag-over');
}

function handleDragLeave(event) {
    event.currentTarget.classList.remove('drag-over');
}

function handleDrop(event, newDate) {
    event.preventDefault();
    event.currentTarget.classList.remove('drag-over');

    if (!draggedTaskId) return;

    const task = app.tasks.find(t => t.id === draggedTaskId);
    if (task) {
        // 更新任务的截止日期
        const [year, month, day] = newDate.split('-').map(Number);
        task.deadline = new Date(year, month - 1, day, 12, 0, 0).toISOString();

        app.saveTasks();
        calendar.renderWeek();
        app.showNotification('任务已移动');
    }

    draggedTaskId = null;
}

// 显示任务详情
function showTaskDetail(taskId) {
    const task = app.tasks.find(t => t.id === taskId);
    if (!task) return;

    const modal = document.getElementById('taskDetailModal');
    const content = document.getElementById('taskDetailContent');

    const categoryText = task.category === 'work' ? '工作' : '生活';
    const priorityText = { high: '高', medium: '中', low: '低' }[task.priority] || '中';
    const statusText = task.status === 'completed' ? '已完成' : '进行中';

    content.innerHTML = `
        <div class="space-y-4">
            <div>
                <h4 class="text-xl font-bold text-gray-900">${app.escapeHtml(task.title)}</h4>
                <p class="text-gray-600 mt-2">${task.description ? app.escapeHtml(task.description) : '无描述'}</p>
            </div>
            <div class="grid grid-cols-2 gap-4">
                <div class="bg-gray-50 rounded-lg p-3">
                    <div class="text-xs text-gray-500 mb-1">分类</div>
                    <div class="font-medium text-gray-900">${categoryText}</div>
                </div>
                <div class="bg-gray-50 rounded-lg p-3">
                    <div class="text-xs text-gray-500 mb-1">优先级</div>
                    <div class="font-medium text-gray-900">${priorityText}</div>
                </div>
                <div class="bg-gray-50 rounded-lg p-3">
                    <div class="text-xs text-gray-500 mb-1">状态</div>
                    <div class="font-medium ${task.status === 'completed' ? 'text-green-600' : 'text-blue-600'}">${statusText}</div>
                </div>
                <div class="bg-gray-50 rounded-lg p-3">
                    <div class="text-xs text-gray-500 mb-1">截止时间</div>
                    <div class="font-medium text-gray-900">${task.deadline ? new Date(task.deadline).toLocaleString('zh-CN') : '未设置'}</div>
                </div>
            </div>
            <div class="flex gap-3 pt-4">
                <button onclick="toggleTaskFromDetail('${task.id}')" class="flex-1 px-4 py-2 ${task.status === 'completed' ? 'bg-gray-500' : 'btn-primary'} text-white rounded-lg font-medium">
                    ${task.status === 'completed' ? '标记未完成' : '标记完成'}
                </button>
                <button onclick="deleteTaskFromDetail('${task.id}')" class="px-4 py-2 bg-red-500 text-white rounded-lg font-medium hover:bg-red-600 transition">
                    <i class="fa fa-trash"></i>
                </button>
            </div>
        </div>
    `;

    modal.style.display = 'flex';
}

// 从详情页切换任务状态
function toggleTaskFromDetail(taskId) {
    app.toggleTask(taskId);
    closeTaskDetail();
    calendar.renderWeek();
}

// 从详情页删除任务
function deleteTaskFromDetail(taskId) {
    if (confirm('确定要删除这个任务吗？')) {
        app.deleteTask(taskId);
        closeTaskDetail();
        calendar.renderWeek();
    }
}

// 关闭任务详情
function closeTaskDetail() {
    const modal = document.getElementById('taskDetailModal');
    modal.style.display = 'none';
}

// 全局函数
function changeWeek(offset) {
    calendar.changeWeek(offset);
}

function goToToday() {
    calendar.goToToday();
}

// 点击弹窗外部关闭
document.addEventListener('DOMContentLoaded', () => {
    const modal = document.getElementById('taskDetailModal');
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeTaskDetail();
            }
        });
    }
});

// 初始化日历
let calendar;
document.addEventListener('DOMContentLoaded', () => {
    // 等待app初始化后再创建日历
    setTimeout(() => {
        if (typeof app !== 'undefined') {
            calendar = new WeeklyCalendar(app);
        }
    }, 100);
});
