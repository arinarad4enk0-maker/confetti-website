// Функция показа toast-уведомления
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => toast.remove(), 3000);
}

// Функция показа ошибки под полем
function showFieldError(field, message) {
    field.classList.add('error');
    const errorEl = document.getElementById(field.id + '-error');
    if (errorEl) errorEl.textContent = message;
}

// Очистка всех ошибок
function clearErrors() {
    document.querySelectorAll('.error').forEach(el => el.classList.remove('error'));
    document.querySelectorAll('.error-msg').forEach(el => el.textContent = '');
}

document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const profileSection = document.getElementById('profile-section');
    const authLink = document.getElementById('auth-link');
    const tabs = document.querySelectorAll('.auth-tab');

    // Переключение вкладок
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            clearErrors(); // Очищаем ошибки при переключении

            if (tab.dataset.tab === 'login') {
                loginForm.classList.remove('hidden');
                registerForm.classList.add('hidden');
            } else {
                loginForm.classList.add('hidden');
                registerForm.classList.remove('hidden');
            }
        });
    });

    // Обработка регистрации
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            clearErrors();

            const name = document.getElementById('reg-name');
            const email = document.getElementById('reg-email');
            const phone = document.getElementById('reg-phone');
            const password = document.getElementById('reg-password');

            let hasError = false;

            // Валидация имени
            if (name.value.trim().length < 2) {
                showFieldError(name, 'Имя должно содержать минимум 2 символа');
                hasError = true;
            }

            // Валидация email
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email.value.trim())) {
                showFieldError(email, 'Введите корректный email');
                hasError = true;
            }

            // Валидация телефона (такая же как в checkout)
            const phoneRaw = phone.value.trim();
            const digits = phoneRaw.replace(/\D/g, '');
            const phoneOk = /^(\+7|8)?\s?\(?\d{3}\)?[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}$/.test(phoneRaw)
                && (digits.length === 10 || digits.length === 11);

            if (!phoneOk) {
                showFieldError(phone, 'Введите телефон в формате +7 (999) 123-45-67');
                hasError = true;
            }

            // Валидация пароля
            if (password.value.length < 6) {
                showFieldError(password, 'Пароль должен быть не менее 6 символов');
                hasError = true;
            }

            if (hasError) return;

            try {
                const response = await fetch('/api/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        name: name.value.trim(),
                        email: email.value.trim(),
                        phone: phone.value.trim(),
                        password: password.value
                    })
                });

                const data = await response.json();

                if (!response.ok) {
                    // Если email занят или другая ошибка сервера
                    if (data.error.includes('email')) {
                        showFieldError(email, data.error);
                    } else {
                        showToast(data.error || 'Ошибка регистрации', 'error');
                    }
                    return;
                }

                showToast('Регистрация успешна! Теперь войдите в аккаунт.', 'success');
                tabs[0].click(); // Переключаем на вкладку входа
                registerForm.reset();

            } catch (err) {
                showToast('Ошибка сети. Проверьте подключение.', 'error');
            }
        });
    }

    // Обработка входа
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            clearErrors();

            const email = document.getElementById('login-email');
            const password = document.getElementById('login-password');

            let hasError = false;

            if (!email.value.trim()) {
                showFieldError(email, 'Введите email');
                hasError = true;
            }

            if (password.value.length < 1) {
                showFieldError(password, 'Введите пароль');
                hasError = true;
            }

            if (hasError) return;

            try {
                const response = await fetch('/api/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        email: email.value.trim(),
                        password: password.value
                    })
                });

                const data = await response.json();

                if (!response.ok) {
                    showToast(data.error || 'Неверный email или пароль', 'error');
                    return;
                }

                // Сохраняем токен от сервера
                localStorage.setItem('confettiToken', data.token);

                showToast(`Добро пожаловать, ${data.user.name}!`, 'success');

                // Перенаправляем на профиль или обновляем навигацию
                setTimeout(() => {
                    window.location.href = 'auth.html'; // Перезагрузка для обновления состояния
                }, 1000);

            } catch (err) {
                showToast('Ошибка сети. Проверьте подключение.', 'error');
            }
        });
    }

    // Обработка выхода
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('confettiToken');
            localStorage.removeItem('confettiCurrentUser');
            showToast('Вы вышли из аккаунта', 'info');
            setTimeout(() => location.reload(), 1000);
        });
    }

    // Проверка авторизации при загрузке
    const token = localStorage.getItem('confettiToken');
    if (token && profileSection) {
        // Запрашиваем данные текущего пользователя с сервера
        fetch('/api/me', {
            headers: { 'Authorization': `Bearer ${token}` }
        })
            .then(res => res.json())
            .then(user => {
                if (user.id) {
                    showProfile(user);
                } else {
                    // Токен недействителен
                    localStorage.removeItem('confettiToken');
                }
            })
            .catch(() => {
                localStorage.removeItem('confettiToken');
            });
    }

    function showProfile(user) {
        if (loginForm) loginForm.classList.add('hidden');
        if (registerForm) registerForm.classList.add('hidden');

        if (profileSection) {
            profileSection.classList.remove('hidden');
            document.getElementById('profile-name').textContent = user.name;
            document.getElementById('profile-email').textContent = user.email;
            document.getElementById('profile-phone').textContent = user.phone || 'Не указан';
        }

        if (authLink) {
            authLink.textContent = user.name;
            authLink.href = 'auth.html';
        }
    }
});