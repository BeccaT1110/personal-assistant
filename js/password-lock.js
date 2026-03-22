/**
 * 密码锁模块
 * 为应用提供简单的密码保护功能
 */

class PasswordLock {
    constructor() {
        this.storageKey = 'rebecca_app_password';
        this.sessionKey = 'rebecca_app_unlocked';
        this.setupAttemptsKey = 'rebecca_setup_attempts';
        this.maxAttempts = 3;
    }

    /**
     * 检查是否已设置密码
     */
    isPasswordSet() {
        return localStorage.getItem(this.storageKey) !== null;
    }

    /**
     * 检查会话是否已解锁
     */
    isUnlocked() {
        return sessionStorage.getItem(this.sessionKey) === 'true';
    }

    /**
     * 设置密码
     */
    setPassword(password) {
        if (!password || password.length < 4) {
            throw new Error('密码长度至少为4位');
        }

        // 简单的哈希处理（不用于高安全性场景）
        const hash = this.simpleHash(password);
        localStorage.setItem(this.storageKey, hash);
        sessionStorage.setItem(this.sessionKey, 'true');
        return true;
    }

    /**
     * 验证密码
     */
    verifyPassword(password) {
        const storedHash = localStorage.getItem(this.storageKey);
        const inputHash = this.simpleHash(password);
        return storedHash === inputHash;
    }

    /**
     * 解锁应用
     */
    unlock(password) {
        if (this.verifyPassword(password)) {
            sessionStorage.setItem(this.sessionKey, 'true');
            return true;
        }
        return false;
    }

    /**
     * 锁定应用
     */
    lock() {
        sessionStorage.removeItem(this.sessionKey);
    }

    /**
     * 修改密码
     */
    changePassword(oldPassword, newPassword) {
        if (!this.verifyPassword(oldPassword)) {
            throw new Error('原密码错误');
        }

        if (!newPassword || newPassword.length < 4) {
            throw new Error('新密码长度至少为4位');
        }

        this.setPassword(newPassword);
        return true;
    }

    /**
     * 清除密码
     */
    clearPassword() {
        localStorage.removeItem(this.storageKey);
        sessionStorage.removeItem(this.sessionKey);
    }

    /**
     * 简单的哈希函数
     * 注意：这不适用于高安全性场景，仅用于防止明文存储
     */
    simpleHash(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32bit integer
        }
        return hash.toString(36);
    }

    /**
     * 检查设置尝试次数（防止暴力破解）
     */
    getSetupAttempts() {
        const attempts = localStorage.getItem(this.setupAttemptsKey);
        return attempts ? parseInt(attempts) : 0;
    }

    incrementSetupAttempts() {
        const attempts = this.getSetupAttempts() + 1;
        localStorage.setItem(this.setupAttemptsKey, attempts.toString());
        return attempts;
    }

    resetSetupAttempts() {
        localStorage.removeItem(this.setupAttemptsKey);
    }

    /**
     * 检查是否被锁定
     */
    isLocked() {
        return this.getSetupAttempts() >= this.maxAttempts;
    }
}

// 如果密码未设置，显示设置界面
// 如果密码已设置但未解锁，显示解锁界面
function initPasswordLock() {
    const lock = new PasswordLock();

    // 如果已解锁，直接显示应用
    if (lock.isUnlocked()) {
        showApp();
        return;
    }

    // 如果未设置密码，显示设置界面
    if (!lock.isPasswordSet()) {
        showPasswordSetup();
        return;
    }

    // 如果已设置密码但未解锁，显示解锁界面
    showPasswordUnlock();
}

/**
 * 显示密码设置界面
 */
function showPasswordSetup() {
    // 创建遮罩层
    const lockScreen = document.createElement('div');
    lockScreen.id = 'passwordLockScreen';
    lockScreen.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 9999;
        padding: 20px;
    `;

    lockScreen.innerHTML = `
        <div class="password-card" style="
            background: white;
            border-radius: 24px;
            padding: 40px;
            max-width: 400px;
            width: 100%;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
        ">
            <div style="text-align: center; margin-bottom: 30px;">
                <div style="
                    width: 80px;
                    height: 80px;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    margin: 0 auto 20px;
                ">
                    <i class="fa fa-lock" style="font-size: 36px; color: white;"></i>
                </div>
                <h2 style="
                    font-size: 24px;
                    font-weight: bold;
                    color: #1f2937;
                    margin-bottom: 8px;
                ">设置访问密码</h2>
                <p style="
                    font-size: 14px;
                    color: #6b7280;
                ">首次使用需要设置密码（至少4位）</p>
            </div>

            <div style="margin-bottom: 20px;">
                <label style="
                    display: block;
                    font-size: 14px;
                    font-weight: 500;
                    color: #374151;
                    margin-bottom: 8px;
                ">设置密码</label>
                <input
                    type="password"
                    id="setupPassword"
                    placeholder="请输入密码（至少4位）"
                    style="
                        width: 100%;
                        padding: 12px 16px;
                        border: 2px solid #e5e7eb;
                        border-radius: 12px;
                        font-size: 16px;
                        outline: none;
                        transition: border-color 0.2s;
                        box-sizing: border-box;
                    "
                    onfocus="this.style.borderColor='#667eea'"
                    onblur="this.style.borderColor='#e5e7eb'"
                />
            </div>

            <div style="margin-bottom: 20px;">
                <label style="
                    display: block;
                    font-size: 14px;
                    font-weight: 500;
                    color: #374151;
                    margin-bottom: 8px;
                ">确认密码</label>
                <input
                    type="password"
                    id="setupPasswordConfirm"
                    placeholder="请再次输入密码"
                    style="
                        width: 100%;
                        padding: 12px 16px;
                        border: 2px solid #e5e7eb;
                        border-radius: 12px;
                        font-size: 16px;
                        outline: none;
                        transition: border-color 0.2s;
                        box-sizing: border-box;
                    "
                    onfocus="this.style.borderColor='#667eea'"
                    onblur="this.style.borderColor='#e5e7eb'"
                />
            </div>

            <div id="setupError" style="
                display: none;
                background: #fee2e2;
                color: #991b1b;
                padding: 12px;
                border-radius: 8px;
                font-size: 14px;
                margin-bottom: 20px;
            "></div>

            <button
                onclick="handlePasswordSetup()"
                style="
                    width: 100%;
                    padding: 14px;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                    border: none;
                    border-radius: 12px;
                    font-size: 16px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: transform 0.2s;
                "
                onmouseover="this.style.transform='translateY(-2px)'"
                onmouseout="this.style.transform='translateY(0)'"
            >
                完成设置
            </button>

            <div style="
                margin-top: 20px;
                padding: 12px;
                background: #fef3c7;
                border-radius: 8px;
                font-size: 12px;
                color: #92400e;
            ">
                <i class="fa fa-info-circle"></i>
                密码保存在本地浏览器中，请妥善保管。忘记密码需要清除浏览器数据。
            </div>
        </div>
    `;

    document.body.appendChild(lockScreen);
    document.body.style.overflow = 'hidden';
}

/**
 * 显示密码解锁界面
 */
function showPasswordUnlock() {
    const lock = new PasswordLock();

    // 创建遮罩层
    const lockScreen = document.createElement('div');
    lockScreen.id = 'passwordLockScreen';
    lockScreen.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 9999;
        padding: 20px;
    `;

    lockScreen.innerHTML = `
        <div class="password-card" style="
            background: white;
            border-radius: 24px;
            padding: 40px;
            max-width: 400px;
            width: 100%;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
        ">
            <div style="text-align: center; margin-bottom: 30px;">
                <div style="
                    width: 80px;
                    height: 80px;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    margin: 0 auto 20px;
                ">
                    <i class="fa fa-lock" style="font-size: 36px; color: white;"></i>
                </div>
                <h2 style="
                    font-size: 24px;
                    font-weight: bold;
                    color: #1f2937;
                    margin-bottom: 8px;
                ">欢迎回来</h2>
                <p style="
                    font-size: 14px;
                    color: #6b7280;
                ">请输入密码访问应用</p>
            </div>

            <div style="margin-bottom: 20px;">
                <label style="
                    display: block;
                    font-size: 14px;
                    font-weight: 500;
                    color: #374151;
                    margin-bottom: 8px;
                ">密码</label>
                <input
                    type="password"
                    id="unlockPassword"
                    placeholder="请输入密码"
                    onkeypress="if(event.key==='Enter')handlePasswordUnlock()"
                    style="
                        width: 100%;
                        padding: 12px 16px;
                        border: 2px solid #e5e7eb;
                        border-radius: 12px;
                        font-size: 16px;
                        outline: none;
                        transition: border-color 0.2s;
                        box-sizing: border-box;
                    "
                    onfocus="this.style.borderColor='#667eea'"
                    onblur="this.style.borderColor='#e5e7eb'"
                />
            </div>

            <div id="unlockError" style="
                display: none;
                background: #fee2e2;
                color: #991b1b;
                padding: 12px;
                border-radius: 8px;
                font-size: 14px;
                margin-bottom: 20px;
            "></div>

            <button
                onclick="handlePasswordUnlock()"
                style="
                    width: 100%;
                    padding: 14px;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                    border: none;
                    border-radius: 12px;
                    font-size: 16px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: transform 0.2s;
                "
                onmouseover="this.style.transform='translateY(-2px)'"
                onmouseout="this.style.transform='translateY(0)'"
            >
                解锁
            </button>

            <div style="
                margin-top: 20px;
                text-align: center;
                font-size: 12px;
                color: #6b7280;
            ">
                忘记密码？<a href="#" onclick="showForgotPasswordHint(); return false;" style="color: #667eea;">查看提示</a>
            </div>
        </div>
    `;

    document.body.appendChild(lockScreen);
    document.body.style.overflow = 'hidden';

    // 自动聚焦到密码输入框
    setTimeout(() => {
        document.getElementById('unlockPassword')?.focus();
    }, 100);
}

/**
 * 处理密码设置
 */
function handlePasswordSetup() {
    const password = document.getElementById('setupPassword').value;
    const confirm = document.getElementById('setupPasswordConfirm').value;
    const errorDiv = document.getElementById('setupError');

    // 验证密码
    if (!password || password.length < 4) {
        errorDiv.textContent = '密码长度至少为4位';
        errorDiv.style.display = 'block';
        return;
    }

    if (password !== confirm) {
        errorDiv.textContent = '两次输入的密码不一致';
        errorDiv.style.display = 'block';
        return;
    }

    try {
        const lock = new PasswordLock();
        lock.setPassword(password);
        lock.resetSetupAttempts();

        // 移除锁屏界面
        removePasswordLock();
        showApp();

        // 显示成功提示
        showNotification('密码设置成功！', 'success');
    } catch (error) {
        errorDiv.textContent = error.message;
        errorDiv.style.display = 'block';
    }
}

/**
 * 处理解锁
 */
function handlePasswordUnlock() {
    const password = document.getElementById('unlockPassword').value;
    const errorDiv = document.getElementById('unlockError');
    const lock = new PasswordLock();

    if (!password) {
        errorDiv.textContent = '请输入密码';
        errorDiv.style.display = 'block';
        return;
    }

    if (lock.unlock(password)) {
        // 密码正确
        lock.resetSetupAttempts();
        removePasswordLock();
        showApp();
        showNotification('解锁成功！', 'success');
    } else {
        // 密码错误
        const attempts = lock.incrementSetupAttempts();

        if (attempts >= lock.maxAttempts) {
            errorDiv.textContent = `密码错误次数过多，请刷新页面重试`;
            errorDiv.style.display = 'block';
            document.getElementById('unlockPassword').disabled = true;
        } else {
            errorDiv.textContent = `密码错误，还有 ${lock.maxAttempts - attempts} 次机会`;
            errorDiv.style.display = 'block';
            document.getElementById('unlockPassword').value = '';
        }
    }
}

/**
 * 显示忘记密码提示
 */
function showForgotPasswordHint() {
    alert('忘记密码解决方法：\n\n1. 清除浏览器数据：\n   设置 → Safari → 清除历史记录与网站数据\n\n2. 或使用无痕模式访问（但数据会清空）\n\n3. 密码保存在本地，开发者无法查看或恢复');
}

/**
 * 移除密码锁屏界面
 */
function removePasswordLock() {
    const lockScreen = document.getElementById('passwordLockScreen');
    if (lockScreen) {
        lockScreen.remove();
        document.body.style.overflow = '';
    }
}

/**
 * 显示应用
 */
function showApp() {
    const app = document.getElementById('mainApp');
    if (app) {
        app.style.display = 'block';
    }
}

/**
 * 显示通知
 */
function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 16px 24px;
        background: ${type === 'success' ? '#10b981' : '#ef4444'};
        color: white;
        border-radius: 12px;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);
        z-index: 10000;
        font-size: 14px;
        font-weight: 500;
        animation: slideIn 0.3s ease;
    `;
    notification.textContent = message;

    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// 添加动画
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }

    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// 导出到全局
window.PasswordLock = PasswordLock;
window.initPasswordLock = initPasswordLock;
