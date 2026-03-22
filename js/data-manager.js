// 数据管理器 - 处理数据导出、导入、备份

class DataManager {
    constructor(app) {
        this.app = app;
        this.storageKey = 'personalAssistantTasks';
        this.backupKey = 'personalAssistantBackups';
    }

    // 导出数据为JSON文件
    exportData() {
        const data = {
            version: '1.0',
            exportDate: new Date().toISOString(),
            tasks: this.app.tasks
        };

        const jsonStr = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `rebecca-assistant-backup-${this.getDateString()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.app.showNotification('数据已导出');
    }

    // 导入数据
    importData(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();

            reader.onload = (e) => {
                try {
                    const data = JSON.parse(e.target.result);

                    // 验证数据格式
                    if (!data.tasks || !Array.isArray(data.tasks)) {
                        throw new Error('数据格式不正确');
                    }

                    // 询问用户导入方式
                    const mode = confirm(
                        `找到 ${data.tasks.length} 个任务\n\n` +
                        `点击"确定"：覆盖现有数据\n` +
                        `点击"取消"：合并到现有数据`
                    );

                    if (mode) {
                        // 覆盖模式
                        this.app.tasks = data.tasks;
                    } else {
                        // 合并模式（避免重复ID）
                        const existingIds = new Set(this.app.tasks.map(t => t.id));
                        const newTasks = data.tasks.filter(t => !existingIds.has(t.id));
                        this.app.tasks = [...newTasks, ...this.app.tasks];
                    }

                    this.app.saveTasks();
                    this.app.renderTasks();
                    this.app.updateStats();

                    resolve({
                        success: true,
                        message: mode ? '数据已覆盖导入' : `已合并 ${data.tasks.length} 个任务`
                    });
                } catch (error) {
                    reject(new Error('导入失败：' + error.message));
                }
            };

            reader.onerror = () => reject(new Error('文件读取失败'));
            reader.readAsText(file);
        });
    }

    // 创建自动备份
    createBackup() {
        const backup = {
            version: '1.0',
            backupDate: new Date().toISOString(),
            tasks: this.app.tasks
        };

        const backups = this.getBackups();
        backups.push(backup);

        // 只保留最近10个备份
        if (backups.length > 10) {
            backups.shift();
        }

        localStorage.setItem(this.backupKey, JSON.stringify(backups));
        this.app.showNotification('备份已创建');
    }

    // 获取所有备份
    getBackups() {
        const saved = localStorage.getItem(this.backupKey);
        return saved ? JSON.parse(saved) : [];
    }

    // 恢复备份
    restoreBackup(backupIndex) {
        const backups = this.getBackups();
        if (backupIndex < 0 || backupIndex >= backups.length) {
            throw new Error('备份不存在');
        }

        const backup = backups[backupIndex];
        if (confirm(`确定要恢复 ${this.formatDate(backup.backupDate)} 的备份吗？\n当前数据将被覆盖。`)) {
            this.app.tasks = backup.tasks;
            this.app.saveTasks();
            this.app.renderTasks();
            this.app.updateStats();
            this.app.showNotification('备份已恢复');
        }
    }

    // 清除所有数据
    clearAllData() {
        if (confirm('确定要清除所有数据吗？此操作不可恢复！')) {
            if (confirm('再次确认：真的要删除所有任务吗？')) {
                this.app.tasks = [];
                this.app.saveTasks();
                this.app.renderTasks();
                this.app.updateStats();
                this.app.showNotification('所有数据已清除');
            }
        }
    }

    // 获取数据统计
    getDataStats() {
        return {
            totalTasks: this.app.tasks.length,
            completedTasks: this.app.tasks.filter(t => t.status === 'completed').length,
            workTasks: this.app.tasks.filter(t => t.category === 'work').length,
            lifeTasks: this.app.tasks.filter(t => t.category === 'life').length,
            dataSize: new Blob([JSON.stringify(this.app.tasks)]).size,
            backupCount: this.getBackups().length
        };
    }

    // 工具方法
    getDateString() {
        const now = new Date();
        return now.toISOString().split('T')[0];
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleString('zh-CN');
    }
}
