// River Dice 공통 JavaScript 함수들 - 업데이트됨

// 전역 변수
let currentModal = null;
let currentUser = null;

// 공통 유틸리티 함수들
const Utils = {
    // 요소 선택자
    $(selector) {
        return document.querySelector(selector);
    },
    
    $$(selector) {
        return document.querySelectorAll(selector);
    },
    
    // 클래스 토글
    toggleClass(element, className) {
        element.classList.toggle(className);
    },
    
    // 랜덤 숫자 생성
    random(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    },
    
    // 숫자 포맷팅
    formatNumber(num) {
        return num.toLocaleString();
    },
    
    // 현재 시간 포맷팅
    formatTime() {
        return new Date().toLocaleTimeString('ko-KR', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
    },

    // 날짜 포맷팅
    formatDate(date) {
        return new Date(date).toLocaleDateString('ko-KR');
    },

    // 상대 시간 포맷팅 (몇 분 전, 몇 시간 전)
    formatRelativeTime(date) {
        const now = new Date();
        const targetDate = new Date(date);
        const diffMs = now - targetDate;
        const diffMinutes = Math.floor(diffMs / (1000 * 60));
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        if (diffMinutes < 1) return '방금 전';
        if (diffMinutes < 60) return `${diffMinutes}분 전`;
        if (diffHours < 24) return `${diffHours}시간 전`;
        if (diffDays < 7) return `${diffDays}일 전`;
        return this.formatDate(date);
    }
};

// 로그인 상태 관리 클래스
class AuthManager {
    static init() {
        // 🔧 기존 로그인 상태 확인 (강제 로그아웃 제거)
        this.checkLoginStatus();
        this.updateUI();
        
        // 페이지 로드시 로그인 상태 확인
        if (this.isLoggedIn()) {
            this.updateUserInfo();
            console.log('✅ 기존 로그인 상태 유지됨');
        } else {
            console.log('🔓 로그아웃 상태');
        }
    }

    static isLoggedIn() {
        const user = Storage.get('currentUser');
        return user && user.loginTime && (Date.now() - user.loginTime < 24 * 60 * 60 * 1000); // 24시간
    }

    // 🔧 페이지 초기 로드시에만 호출되는 강제 로그아웃 (로그인 페이지에서만 사용)
    static forceLogoutOnLoginPage() {
        // 로그인 페이지에서만 실행
        if (window.location.pathname.includes('login.html')) {
            Storage.remove('currentUser');
            Storage.remove('rememberedEmail');
            currentUser = null;
            console.log('🔓 로그인 페이지: 기본 로그아웃 상태로 설정됨');
        }
    }

    // 일반적인 로그아웃 (기존과 동일)
    static forceLogout() {
        Storage.remove('currentUser');
        Storage.remove('rememberedEmail');
        currentUser = null;
        console.log('🔓 로그아웃 처리됨');
    }

    static getCurrentUser() {
        if (this.isLoggedIn()) {
            return Storage.get('currentUser');
        }
        return null;
    }

    static updateUI() {
        const authLinks = Utils.$('.auth-links');
        if (!authLinks) return;

        if (this.isLoggedIn()) {
            const user = this.getCurrentUser();
            if (user) {
                console.log('🎨 로그인 상태 UI 표시:', user.username);
                authLinks.innerHTML = `
                    <div class="user-info" style="display: flex; align-items: center; gap: 15px;">
                        <div class="user-profile" style="display: flex; align-items: center; gap: 8px; color: white; background: rgba(255,255,255,0.1); padding: 8px 15px; border-radius: 20px;">
                            <span style="font-size: 16px;">◉</span>
                            <span style="font-weight: 600;">${user.username}</span>
                            <span style="font-size: 12px; opacity: 0.8;">|</span>
                            <span style="font-size: 12px; opacity: 0.8;">${Utils.formatNumber(user.gold || 0)}G</span>
                        </div>
                        <button onclick="AuthManager.logout()" style="background: rgba(255,255,255,0.2); color: white; border: none; padding: 8px 16px; border-radius: 20px; cursor: pointer; font-size: 12px; transition: all 0.3s ease;" onmouseover="this.style.background='rgba(255,255,255,0.3)'" onmouseout="this.style.background='rgba(255,255,255,0.2)'">로그아웃</button>
                    </div>
                `;
            }
        } else {
            console.log('🎨 로그아웃 상태 UI 표시');
            authLinks.innerHTML = `
                <a href="signup.html">회원가입</a>
                <a href="login.html">로그인</a>
            `;
        }
    }

    static logout() {
        if (confirm('로그아웃 하시겠습니까?')) {
            this.forceLogout();
            Notification.success('로그아웃되었습니다.');
            this.updateUI(); // UI 즉시 업데이트
            setTimeout(() => {
                location.href = 'index.html';
            }, 1000);
        }
    }

    static updateUserInfo() {
        // 사용자 정보 업데이트 (필요한 경우)
        const user = this.getCurrentUser();
        if (user) {
            currentUser = user;
        }
    }

    static checkLoginStatus() {
        const user = Storage.get('currentUser');
        if (user && (!user.loginTime || Date.now() - user.loginTime > 24 * 60 * 60 * 1000)) {
            // 로그인 시간이 24시간 지났으면 자동 로그아웃
            this.forceLogout();
            if (window.location.pathname !== '/index.html' && window.location.pathname !== '/') {
                Notification.info('로그인 시간이 만료되었습니다. 다시 로그인해주세요.');
            }
        }
    }

    // 🆕 로그인 성공 시 호출할 함수
    static loginSuccess(userData) {
        Storage.set('currentUser', {
            username: userData.username,
            gold: userData.gold,
            skins: userData.skins,
            userType: userData.userType || 'user',
            loginTime: Date.now()
        });
        
        currentUser = Storage.get('currentUser');
        this.updateUI();
        console.log('✅ 로그인 성공, UI 업데이트됨');
    }
}

// 알림 시스템 (눈 이모지 ◉로 변경)
const Notification = {
    show(message, type = 'info', duration = 5000) {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <span>${message}</span>
            <button onclick="this.parentElement.remove()">×</button>
        `;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            if (notification.parentElement) {
                notification.remove();
            }
        }, duration);
    },
    
    success(message) { this.show(message, 'success'); },
    error(message) { this.show(message, 'error'); },
    info(message) { this.show(message, 'info'); }
};

// 모달 시스템
const Modal = {
    open(modalId, content = null) {
        const modal = Utils.$(`#${modalId}`);
        if (!modal) return;
        
        if (content) {
            const contentElement = modal.querySelector('.modal-body') || modal.querySelector('#' + modalId.replace('Modal', 'Details'));
            if (contentElement) contentElement.innerHTML = content;
        }
        
        modal.style.display = 'block';
        currentModal = modalId;
        document.body.style.overflow = 'hidden';
    },
    
    close(modalId = null) {
        const targetModal = modalId || currentModal;
        if (!targetModal) return;
        
        const modal = Utils.$(`#${targetModal}`);
        if (modal) {
            modal.style.display = 'none';
            currentModal = null;
            document.body.style.overflow = 'auto';
        }
    },
    
    closeAll() {
        Utils.$('.modal').forEach(modal => {
            modal.style.display = 'none';
        });
        currentModal = null;
        document.body.style.overflow = 'auto';
    }
};

// 로딩 시스템
const Loading = {
    show(message = '처리중...') {
        let overlay = Utils.$('#loadingOverlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'loadingOverlay';
            overlay.className = 'loading-overlay';
            overlay.innerHTML = `
                <div class="loading-spinner">
                    <div class="spinner"></div>
                    <p>${message}</p>
                </div>
            `;
            document.body.appendChild(overlay);
        }
        overlay.style.display = 'flex';
    },
    
    hide() {
        const overlay = Utils.$('#loadingOverlay');
        if (overlay) overlay.style.display = 'none';
    }
};

// 폼 유틸리티
const Form = {
    validate(formElement) {
        const inputs = formElement.querySelectorAll('input[required], select[required], textarea[required]');
        let isValid = true;
        
        inputs.forEach(input => {
            if (!input.value.trim()) {
                this.showError(input, '필수 항목입니다.');
                isValid = false;
            } else {
                this.clearError(input);
            }
        });
        
        return isValid;
    },
    
    showError(input, message) {
        this.clearError(input);
        input.style.borderColor = '#ff6b6b';
        
        const error = document.createElement('div');
        error.className = 'validation-message error';
        error.textContent = message;
        input.parentElement.appendChild(error);
    },
    
    clearError(input) {
        input.style.borderColor = '#ddd';
        const error = input.parentElement.querySelector('.validation-message');
        if (error) error.remove();
    },
    
    reset(formElement) {
        formElement.reset();
        const errors = formElement.querySelectorAll('.validation-message');
        errors.forEach(error => error.remove());
        
        const inputs = formElement.querySelectorAll('input, select, textarea');
        inputs.forEach(input => input.style.borderColor = '#ddd');
    }
};

// 애니메이션 유틸리티
const Animation = {
    fadeIn(element, duration = 300) {
        element.style.opacity = '0';
        element.style.display = 'block';
        
        let start = null;
        const animate = (timestamp) => {
            if (!start) start = timestamp;
            const progress = timestamp - start;
            const opacity = Math.min(progress / duration, 1);
            
            element.style.opacity = opacity;
            
            if (progress < duration) {
                requestAnimationFrame(animate);
            }
        };
        
        requestAnimationFrame(animate);
    },
    
    slideUp(element, duration = 300) {
        const height = element.offsetHeight;
        element.style.height = height + 'px';
        element.style.overflow = 'hidden';
        element.style.transition = `height ${duration}ms ease`;
        
        setTimeout(() => {
            element.style.height = '0px';
            setTimeout(() => {
                element.style.display = 'none';
                element.style.height = '';
                element.style.overflow = '';
                element.style.transition = '';
            }, duration);
        }, 10);
    }
};

// 스토리지 유틸리티
const Storage = {
    set(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (e) {
            console.warn('localStorage not available');
        }
    },
    
    get(key, defaultValue = null) {
        try {
            const value = localStorage.getItem(key);
            return value ? JSON.parse(value) : defaultValue;
        } catch (e) {
            return defaultValue;
        }
    },
    
    remove(key) {
        try {
            localStorage.removeItem(key);
        } catch (e) {
            console.warn('localStorage not available');
        }
    }
};

// 이벤트 시스템
const Events = {
    on(element, event, handler) {
        element.addEventListener(event, handler);
    },
    
    off(element, event, handler) {
        element.removeEventListener(event, handler);
    },
    
    once(element, event, handler) {
        const onceHandler = (e) => {
            handler(e);
            element.removeEventListener(event, onceHandler);
        };
        element.addEventListener(event, onceHandler);
    },
    
    delegate(parent, selector, event, handler) {
        parent.addEventListener(event, (e) => {
            if (e.target.matches(selector)) {
                handler(e);
            }
        });
    }
};

// API 호출 유틸리티
const API = {
    baseURL: 'http://localhost:3000/api',
    
    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };
        
        try {
            const response = await fetch(url, config);
            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.message || '서버 오류가 발생했습니다.');
            }
            
            return data;
        } catch (error) {
            console.error('API 요청 오류:', error);
            throw error;
        }
    },
    
    async get(endpoint) {
        return this.request(endpoint, { method: 'GET' });
    },
    
    async post(endpoint, data) {
        return this.request(endpoint, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    },
    
    async put(endpoint, data) {
        return this.request(endpoint, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    },
    
    async delete(endpoint) {
        return this.request(endpoint, { method: 'DELETE' });
    }
};

// 공통 초기화
document.addEventListener('DOMContentLoaded', function() {
    // 인증 관리자 초기화
    AuthManager.init();
    
    // 모달 외부 클릭시 닫기
    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal')) {
            Modal.close();
        }
    });
    
    // ESC 키로 모달 닫기
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && currentModal) {
            Modal.close();
        }
    });
    
    // 모든 .close 버튼에 이벤트 추가
    Events.delegate(document, '.close', 'click', () => Modal.close());
    
    // 폼 실시간 유효성 검사
    Events.delegate(document, 'input[required]', 'blur', function(e) {
        if (!e.target.value.trim()) {
            Form.showError(e.target, '필수 항목입니다.');
        } else {
            Form.clearError(e.target);
        }
    });
    
    // 이메일 유효성 검사
    Events.delegate(document, 'input[type="email"]', 'input', function(e) {
        const email = e.target.value;
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        
        if (email && !emailRegex.test(email)) {
            Form.showError(e.target, '올바른 이메일 형식이 아닙니다.');
        } else {
            Form.clearError(e.target);
        }
    });
    
    // 부드러운 스크롤
    Events.delegate(document, 'a[href^="#"]', 'click', function(e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({ behavior: 'smooth' });
        }
    });

    // 현재 사용자 정보 업데이트
    currentUser = AuthManager.getCurrentUser();
});

// 전역에서 사용할 수 있도록 export
window.Utils = Utils;
window.Notification = Notification;
window.Modal = Modal;
window.Loading = Loading;
window.Form = Form;
window.Animation = Animation;
window.Storage = Storage;
window.Events = Events;
window.API = API;
window.AuthManager = AuthManager;