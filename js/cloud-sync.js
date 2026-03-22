// 云同步服务 - Supabase集成

class CloudSyncService {
    constructor(app) {
        this.app = app;
        this.supabaseUrl = localStorage.getItem('supabase_url') || '';
        this.supabaseKey = localStorage.getItem('supabase_key') || '';
        this.client = null;
        this.syncEnabled = false;
        this.isOnline = navigator.onLine;
        this.lastSyncTime = null;
        this.syncInterval = null;

        this.init();
    }

    async init() {
        // 检查配置
        if (!this.isConfigured()) {
            console.log('云同步未配置');
            return;
        }

        // 动态加载Supabase客户端
        await this.loadSupabaseClient();

        if (this.client) {
            this.syncEnabled = true;
            this.setupRealtimeSync();
            this.startAutoSync();
            this.setupNetworkListeners();
        }
    }

    // 动态加载Supabase SDK
    async loadSupabaseClient() {
        return new Promise((resolve, reject) => {
            if (window.supabase) {
                this.client = window.supabase.createClient(this.supabaseUrl, this.supabaseKey);
                resolve();
                return;
            }

            // 动态加载SDK
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
            script.onload = () => {
                this.client = window.supabase.createClient(this.supabaseUrl, this.supabaseKey);
                resolve();
            };
            script.onerror = () => reject(new Error('加载Supabase SDK失败'));
            document.head.appendChild(script);
        });
    }

    // 检查是否已配置
    isConfigured() {
        return !!this.supabaseUrl && !!this.supabaseKey;
    }

    // 配置云同步
    configure(url, key) {
        this.supabaseUrl = url.trim();
        this.supabaseKey = key.trim();
        localStorage.setItem('supabase_url', this.supabaseUrl);
        localStorage.setItem('supabase_key', this.supabaseKey);
        this.init();
    }

    // 清除配置
    clearConfig() {
        this.supabaseUrl = '';
        this.supabaseKey = '';
        localStorage.removeItem('supabase_url');
        localStorage.removeItem('supabase_key');
        this.syncEnabled = false;
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
        }
    }

    // 设置实时同步
    async setupRealtimeSync() {
        try {
            // 订阅任务变更
            const channel = this.client
                .channel('tasks_changes')
                .on(
                    'postgres_changes',
                    {
                        event: '*',
                        schema: 'public',
                        table: 'tasks',
                        filter: `user_id=eq.${this.getUserId()}`
                    },
                    (payload) => {
                        this.handleRealtimeUpdate(payload);
                    }
                )
                .subscribe();

            console.log('实时同步已启用');
        } catch (error) {
            console.error('启用实时同步失败:', error);
        }
    }

    // 处理实时更新
    async handleRealtimeUpdate(payload) {
        const { eventType, new: newRecord, old: oldRecord } = payload;

        console.log('收到云端更新:', eventType);

        switch (eventType) {
            case 'INSERT':
                // 新增任务
                if (!this.app.tasks.find(t => t.id === newRecord.id)) {
                    this.app.tasks.push(newRecord);
                    this.app.saveTasks();
                    this.app.renderTasks();
                    this.app.updateStats();
                    this.showNotification('新任务已同步', 'success');
                }
                break;

            case 'UPDATE':
                // 更新任务
                const taskIndex = this.app.tasks.findIndex(t => t.id === newRecord.id);
                if (taskIndex !== -1) {
                    // 检查本地版本是否更新
                    const localTask = this.app.tasks[taskIndex];
                    const localUpdatedAt = new Date(localTask.updated_at || localTask.createdAt);
                    const remoteUpdatedAt = new Date(newRecord.updated_at);

                    if (remoteUpdatedAt > localUpdatedAt) {
                        this.app.tasks[taskIndex] = newRecord;
                        this.app.saveTasks();
                        this.app.renderTasks();
                        this.app.updateStats();
                        this.showNotification('任务已更新', 'success');
                    }
                }
                break;

            case 'DELETE':
                // 删除任务
                this.app.tasks = this.app.tasks.filter(t => t.id !== oldRecord.id);
                this.app.saveTasks();
                this.app.renderTasks();
                this.app.updateStats();
                this.showNotification('任务已删除', 'success');
                break;
        }
    }

    // 上传任务到云端
    async uploadTask(task) {
        if (!this.syncEnabled || !this.client) return;

        try {
            const { data, error } = await this.client
                .from('tasks')
                .upsert({
                    ...task,
                    user_id: this.getUserId(),
                    updated_at: new Date().toISOString(),
                    synced_at: new Date().toISOString()
                });

            if (error) throw error;
            return data;
        } catch (error) {
            console.error('上传任务失败:', error);
            throw error;
        }
    }

    // 删除云端任务
    async deleteTask(taskId) {
        if (!this.syncEnabled || !this.client) return;

        try {
            const { error } = await this.client
                .from('tasks')
                .delete()
                .eq('id', taskId)
                .eq('user_id', this.getUserId());

            if (error) throw error;
        } catch (error) {
            console.error('删除云端任务失败:', error);
        }
    }

    // 全量同步
    async fullSync() {
        if (!this.syncEnabled || !this.client) {
            throw new Error('云同步未启用');
        }

        if (!this.isOnline) {
            throw new Error('网络未连接');
        }

        try {
            this.showSyncIndicator('正在同步...');

            // 1. 从云端获取所有任务
            const { data: cloudTasks, error } = await this.client
                .from('tasks')
                .select('*')
                .eq('user_id', this.getUserId());

            if (error) throw error;

            // 2. 合并云端和本地数据
            const localTasksMap = new Map(this.app.tasks.map(t => [t.id, t]));
            const cloudTasksMap = new Map(cloudTasks.map(t => [t.id, t]));

            let newTasks = 0;
            let updatedTasks = 0;

            // 处理云端任务
            for (const [id, cloudTask] of cloudTasksMap) {
                if (!localTasksMap.has(id)) {
                    // 云端有，本地没有 → 添加到本地
                    this.app.tasks.push(cloudTask);
                    newTasks++;
                } else {
                    // 都有 → 比较更新时间
                    const localTask = localTasksMap.get(id);
                    const localTime = new Date(localTask.updated_at || localTask.createdAt);
                    const cloudTime = new Date(cloudTask.updated_at || cloudTask.createdAt);

                    if (cloudTime > localTime) {
                        // 云端更新 → 更新本地
                        const index = this.app.tasks.findIndex(t => t.id === id);
                        if (index !== -1) {
                            this.app.tasks[index] = cloudTask;
                            updatedTasks++;
                        }
                    } else if (localTime > cloudTime) {
                        // 本地更新 → 上传到云端
                        await this.uploadTask(localTask);
                    }
                }
            }

            // 3. 上传本地独有的任务
            for (const [id, localTask] of localTasksMap) {
                if (!cloudTasksMap.has(id)) {
                    await this.uploadTask(localTask);
                    newTasks++;
                }
            }

            // 4. 保存并更新UI
            this.app.saveTasks();
            this.app.renderTasks();
            this.app.updateStats();
            this.lastSyncTime = new Date();

            this.hideSyncIndicator();
            this.showNotification(`同步完成：新增 ${newTasks} 个，更新 ${updatedTasks} 个`, 'success');

            return { newTasks, updatedTasks };
        } catch (error) {
            this.hideSyncIndicator();
            throw error;
        }
    }

    // 自动同步（每5分钟）
    startAutoSync() {
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
        }

        this.syncInterval = setInterval(async () => {
            if (this.isOnline && this.syncEnabled) {
                try {
                    await this.fullSync();
                } catch (error) {
                    console.error('自动同步失败:', error);
                }
            }
        }, 5 * 60 * 1000); // 5分钟
    }

    // 监听网络状态
    setupNetworkListeners() {
        window.addEventListener('online', () => {
            this.isOnline = true;
            this.showNotification('网络已连接', 'success');
            if (this.syncEnabled) {
                this.fullSync();
            }
        });

        window.addEventListener('offline', () => {
            this.isOnline = false;
            this.showNotification('网络已断开，切换到离线模式', 'warning');
        });
    }

    // 获取用户ID（基于设备生成）
    getUserId() {
        let userId = localStorage.getItem('device_user_id');
        if (!userId) {
            userId = 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            localStorage.setItem('device_user_id', userId);
        }
        return userId;
    }

    // 同步单个任务
    async syncTask(task) {
        if (!this.syncEnabled || !this.client) return;

        try {
            await this.uploadTask(task);
            console.log('任务已同步:', task.id);
        } catch (error) {
            console.error('同步任务失败:', error);
        }
    }

    // 显示同步指示器
    showSyncIndicator(message) {
        let indicator = document.getElementById('syncIndicator');
        if (!indicator) {
            indicator = document.createElement('div');
            indicator.id = 'syncIndicator';
            indicator.className = 'fixed top-20 right-4 bg-blue-500 text-white px-4 py-2 rounded-lg shadow-lg z-50 flex items-center gap-2';
            indicator.innerHTML = '<div class="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full"></div><span></span>';
            document.body.appendChild(indicator);
        }
        indicator.querySelector('span').textContent = message;
        indicator.style.display = 'flex';
    }

    // 隐藏同步指示器
    hideSyncIndicator() {
        const indicator = document.getElementById('syncIndicator');
        if (indicator) {
            setTimeout(() => {
                indicator.style.display = 'none';
            }, 2000);
        }
    }

    // 显示通知
    showNotification(message, type = 'info') {
        // 使用app的通知系统
        if (this.app && this.app.showNotification) {
            this.app.showNotification(message);
        } else {
            console.log('通知:', message);
        }
    }

    // 获取同步状态
    getSyncStatus() {
        return {
            enabled: this.syncEnabled,
            online: this.isOnline,
            lastSync: this.lastSyncTime,
            configured: this.isConfigured()
        };
    }

    // 停止同步
    stop() {
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
        }
        this.syncEnabled = false;
    }
}
