document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const profileSection = document.getElementById('profile-section');
    const authLink = document.getElementById('auth-link');
    const tabs = document.querySelectorAll('.auth-tab');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            if (tab.dataset.tab === 'login') {
                loginForm.classList.remove('hidden');
                registerForm.classList.add('hidden');
            } else {
                loginForm.classList.add('hidden');
                registerForm.classList.remove('hidden');
            }
        });
    });

    if (registerForm) {
        registerForm.addEventListener('submit', (e) => {
            e.preventDefault();

            const name = document.getElementById('reg-name').value.trim();
            const email = document.getElementById('reg-email').value.trim();
            const phone = document.getElementById('reg-phone').value.trim();
            const password = document.getElementById('reg-password').value;

            let users = JSON.parse(localStorage.getItem('confettiUsers') || '[]');

            if (users.find(u => u.email === email)) {
                alert('Пользователь с таким email уже существует');
                return;
            }

            users.push({
                id: Date.now(),
                name,
                email,
                phone,
                password,
                createdAt: new Date().toISOString()
            });

            localStorage.setItem('confettiUsers', JSON.stringify(users));
            alert('Регистрация успешна! Теперь войдите в аккаунт.');

            tabs[0].click();
            registerForm.reset();
        });
    }

    if (loginForm) {
        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();

            const email = document.getElementById('login-email').value.trim();
            const password = document.getElementById('login-password').value;

            const users = JSON.parse(localStorage.getItem('confettiUsers') || '[]');
            const user = users.find(u => u.email === email && u.password === password);

            if (user) {
                localStorage.setItem('confettiCurrentUser', JSON.stringify(user));
                alert(`Добро пожаловать, ${user.name}!`);
                showProfile(user);
            } else {
                alert('Неверный email или пароль');
            }
        });
    }

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('confettiCurrentUser');
            location.reload();
        });
    }

    const currentUser = JSON.parse(localStorage.getItem('confettiCurrentUser'));
    if (currentUser) {
        showProfile(currentUser);
    }

    function showProfile(user) {
        if (loginForm) loginForm.classList.add('hidden');
        if (registerForm) registerForm.classList.add('hidden');
        if (profileSection) {
            profileSection.classList.remove('hidden');
            document.getElementById('profile-name').textContent = user.name;
            document.getElementById('profile-email').textContent = user.email;
            document.getElementById('profile-phone').textContent = user.phone;
        }
        if (authLink) {
            authLink.textContent = user.name;
            authLink.href = 'auth.html';
        }
    }
});