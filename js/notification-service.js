// 通知服务 - 浏览器通知和提醒

class NotificationService {
    constructor(app) {
        this.app = app;
        this.permission = 'default';
        this.checkInterval = null;
        this.dailyReminderTime = '09:00'; // 默认每天9点提醒
        this.init();
    }

    async init() {
        // 检查通知权限
        if ('Notification' in window) {
            this.permission = Notification.permission;
        }

        // 从本地存储加载设置
        this.loadSettings();

        // 启动检查任务
        this.startTaskChecker();

        // 设置每日提醒
        this.setupDailyReminder();
    }

    // 请���通知权限
    async requestPermission() {
        if (!('Notification' in window)) {
            throw new Error('当前浏览器不支持通知功能');
        }

        if (this.permission === 'granted') {
            return true;
        }

        if (this.permission === 'denied') {
            throw new Error('通知权限已被拒绝，请在浏览器设置中允许通知');
        }

        try {
            const permission = await Notification.requestPermission();
            this.permission = permission;
            this.saveSettings();

            if (permission === 'granted') {
                // 测试通知
                this.showNotification('Rebecca\'s Assistant', '通知已启用！你会收到任务提醒。', {
                    icon: '📅',
                    tag: 'permission-test'
                });
                return true;
            } else {
                throw new Error('通知权限被拒绝');
            }
        } catch (error) {
            throw new Error('请求通知权限失败：' + error.message);
        }
    }

    // 显示通知
    showNotification(title, body, options = {}) {
        if (this.permission !== 'granted') {
            console.log('通知权限未授予，无法显示通知');
            return;
        }

        const defaultOptions = {
            icon: '📅',
            badge: '📋',
            tag: Date.now().toString(),
            requireInteraction: false,
            silent: false
        };

        const notificationOptions = { ...defaultOptions, ...options };

        try {
            const notification = new Notification(title, {
                body: body,
                icon: notificationOptions.icon,
                badge: notificationOptions.badge,
                tag: notificationOptions.tag,
                requireInteraction: notificationOptions.requireInteraction,
                silent: notificationOptions.silent
            });

            // 点击通知时的处理
            notification.onclick = () => {
                window.focus();
                notification.close();
            };

            // 自动关闭
            setTimeout(() => {
                notification.close();
            }, 10000);

            return notification;
        } catch (error) {
            console.error('显示通知失败:', error);
        }
    }

    // 启动任务检查器（每分钟检查一次）
    startTaskChecker() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
        }

        // 立即检查一次
        this.checkTasks();

        // 每分钟检查一次
        this.checkInterval = setInterval(() => {
            this.checkTasks();
        }, 60000); // 60秒
    }

    // 检查任务并提醒
    checkTasks() {
        const now = new Date();
        const tasks = this.app.tasks || [];

        tasks.forEach(task => {
            if (task.status === 'completed') return;
            if (!task.deadline) return;

            const deadline = new Date(task.deadline);
            const timeDiff = deadline - now;

            // 不同时间点的提醒
            this.checkReminder(task, timeDiff, 3600000, '1小时后到期', 3600000); // 1小时
            this.checkReminder(task, timeDiff, 1800000, '30分钟后到期', 1800000); // 30分钟
            this.checkReminder(task, timeDiff, 900000, '15分钟后到期', 900000); // 15分钟
            this.checkReminder(task, timeDiff, 300000, '5分钟后到期', 300000); // 5分钟
            this.checkOverdue(task, timeDiff);
        });
    }

    // 检查是否需要提醒
    checkReminder(task, timeDiff, threshold, timeText, windowMs) {
        // 检查是否在提醒时间窗口内（前后1分钟）
        if (Math.abs(timeDiff - threshold) < 60000) {
            const reminderKey = `reminder_${task.id}_${threshold}`;
            const lastReminder = localStorage.getItem(reminderKey);

            // 检查是否已经提醒过
            if (lastReminder) {
                const lastReminderTime = parseInt(lastReminder);
                const now = Date.now();
                // 如果在时间窗口内已经提醒过，跳过
                if (now - lastReminderTime < windowMs) {
                    return;
                }
            }

            // 发送提醒
            const priorityText = {
                high: '🔴 高优先级',
                medium: '🟡 中优先级',
                low: '🟢 低优先级'
            }[task.priority] || '';

            this.showNotification(
                `任务提醒：${task.title}`,
                `${priorityText} ${timeText}\n${task.description || ''}`,
                {
                    tag: `task-${task.id}`,
                    requireInteraction: task.priority === 'high'
                }
            );

            // 记录提醒时间
            localStorage.setItem(reminderKey, Date.now().toString());
        }
    }

    // 检查逾期任务
    checkOverdue(task, timeDiff) {
        if (timeDiff < 0 && timeDiff > -60000) { // 刚过期1分钟内
            const overdueKey = `overdue_${task.id}`;
            if (!localStorage.getItem(overdueKey)) {
                this.showNotification(
                    `⚠️ 任务已逾期：${task.title}`,
                    `该任务已于 ${new Date(task.deadline).toLocaleString('zh-CN')} 截止`,
                    {
                        tag: `overdue-${task.id}`,
                        requireInteraction: true
                    }
                );
                localStorage.setItem(overdueKey, Date.now().toString());
            }
        }
    }

    // 设置每日提醒
    setupDailyReminder() {
        // 清除旧的定时器
        if (this.dailyReminderInterval) {
            clearInterval(this.dailyReminderInterval);
        }

        // 每分钟检查是否到了提醒时间
        this.dailyReminderInterval = setInterval(() => {
            this.checkDailyReminder();
        }, 60000);
    }

    // 检查每日提醒
    checkDailyReminder() {
        const now = new Date();
        const [hours, minutes] = this.dailyReminderTime.split(':').map(Number);

        // 检查是否到了提醒时间（前后1分钟内）
        if (now.getHours() === hours && Math.abs(now.getMinutes() - minutes) < 1) {
            const reminderKey = `daily_reminder_${now.toDateString()}`;
            if (!localStorage.getItem(reminderKey)) {
                this.sendDailyReminder();
                localStorage.setItem(reminderKey, Date.now().toString());
            }
        }
    }

    // 发送每日提醒
    sendDailyReminder() {
        const tasks = this.app.tasks || [];
        const today = new Date();
        const todayStr = today.toISOString().split('T')[0];

        // 今日任务
        const todayTasks = tasks.filter(task => {
            if (!task.deadline) return false;
            const taskDate = new Date(task.deadline);
            return taskDate.toISOString().split('T')[0] === todayStr;
        });

        // 待处理任务
        const pendingTasks = tasks.filter(t => t.status !== 'completed');
        const completedToday = tasks.filter(t => {
            if (t.status !== 'completed' || !t.completedAt) return false;
            const completedDate = new Date(t.completedAt);
            return completedDate.toISOString().split('T')[0] === todayStr;
        });

        // 构建提醒消息
        let message = `☀️ 早上好，Rebecca！\n\n`;
        message += `📊 今日统计：\n`;
        message += `• 今日任务：${todayTasks.length}个\n`;
        message += `• 已完成：${completedToday.length}个\n`;
        message += `• 待处理：${pendingTasks.length}个\n`;

        if (todayTasks.length > 0) {
            message += `\n📋 今日任务：\n`;
            todayTasks.slice(0, 5).forEach((task, index) => {
                const priorityIcon = task.priority === 'high' ? '🔴' : task.priority === 'medium' ? '🟡' : '🟢';
                message += `${index + 1}. ${priorityIcon} ${task.title}\n`;
            });
        }

        const urgentTasks = pendingTasks.filter(t => {
            if (!t.deadline || t.status === 'completed') return false;
            const deadline = new Date(t.deadline);
            const timeDiff = deadline - today;
            return timeDiff > 0 && timeDiff < 86400000; // 24小时内到期
        });

        if (urgentTasks.length > 0) {
            message += `\n⚠️ 紧急任务（24小时内）：\n`;
            urgentTasks.forEach(task => {
                message += `• ${task.title}\n`;
            });
        }

        message += `\n💪 加油，开始美好的一天！`;

        this.showNotification(
            '📅 每日任务提醒',
            message,
            {
                tag: `daily-${todayStr}`,
                requireInteraction: true
            }
        );
    }

    // 设置每日提醒时间
    setDailyReminderTime(time) {
        this.dailyReminderTime = time;
        this.saveSettings();
        this.setupDailyReminder();
    }

    // 获取逾期任务
    getOverdueTasks() {
        const now = new Date();
        return this.app.tasks.filter(task => {
            if (task.status === 'completed' || !task.deadline) return false;
            return new Date(task.deadline) < now;
        });
    }

    // 获取即将到期的任务（24小时内）
    getUpcomingTasks() {
        const now = new Date();
        const tomorrow = new Date(now.getTime() + 86400000);
        return this.app.tasks.filter(task => {
            if (task.status === 'completed' || !task.deadline) return false;
            const deadline = new Date(task.deadline);
            return deadline >= now && deadline <= tomorrow;
        });
    }

    // 发送自定义提醒
    sendCustomReminder(title, message, options = {}) {
        this.showNotification(title, message, options);
    }

    // 保存设置到本地存储
    saveSettings() {
        const settings = {
            permission: this.permission,
            dailyReminderTime: this.dailyReminderTime
        };
        localStorage.setItem('notificationSettings', JSON.stringify(settings));
    }

    // 从本地存储加载设置
    loadSettings() {
        const saved = localStorage.getItem('notificationSettings');
        if (saved) {
            try {
                const settings = JSON.parse(saved);
                this.permission = settings.permission || 'default';
                this.dailyReminderTime = settings.dailyReminderTime || '09:00';
            } catch (e) {
                console.error('加载通知设置失败:', e);
            }
        }
    }

    // 清除提醒记录（用于测试）
    clearReminderHistory() {
        const keys = Object.keys(localStorage);
        keys.forEach(key => {
            if (key.startsWith('reminder_') || key.startsWith('overdue_') || key.startsWith('daily_reminder_')) {
                localStorage.removeItem(key);
            }
        });
    }

    // 停止服务
    stop() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
        }
        if (this.dailyReminderInterval) {
            clearInterval(this.dailyReminderInterval);
        }
    }
}
