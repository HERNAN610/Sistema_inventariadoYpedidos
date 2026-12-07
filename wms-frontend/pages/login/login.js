import {
    getCurrentUser,
    login,
    logout,
} from '../../services/auth.js';
import { hasSession } from '../../services/session.js';

function getErrorMessage(error) {
    if (error.status === 401) {
        return 'Usuario o contraseña incorrectos.';
    }
    if (error.status === 400) {
        return 'Revisa los datos ingresados e inténtalo nuevamente.';
    }
    if (error.status === 429) {
        return 'Hay demasiados intentos. Espera un momento antes de volver a intentarlo.';
    }
    if (error.status >= 500) {
        return 'El servicio no está disponible en este momento. Inténtalo más tarde.';
    }
    if (error.status) {
        return 'No fue posible iniciar sesión. Inténtalo nuevamente.';
    }
    return 'No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.';
}

export async function init(root) {
    const form = root.querySelector('#loginForm');
    const usernameInput = root.querySelector('#loginUsername');
    const passwordInput = root.querySelector('#loginPassword');
    const togglePassword = root.querySelector('#togglePassword');
    const submitButton = root.querySelector('#loginSubmit');
    const submitLabel = root.querySelector('#loginSubmitLabel');
    const spinner = root.querySelector('#loginSpinner');
    const feedback = root.querySelector('#loginFeedback');
    let isBusy = false;
    let isDisposed = false;

    function showFeedback(message, pending = false) {
        feedback.textContent = message;
        feedback.hidden = !message;
        feedback.classList.toggle('is-pending', pending);
    }

    function setBusy(busy, label = 'Iniciar sesión') {
        isBusy = busy;
        submitButton.disabled = busy;
        submitButton.setAttribute('aria-busy', String(busy));
        spinner.hidden = !busy;
        submitLabel.textContent = label;
    }

    function clearFieldError(event) {
        event.currentTarget.removeAttribute('aria-invalid');
    }

    function togglePasswordVisibility() {
        const shouldShow = passwordInput.type === 'password';
        passwordInput.type = shouldShow ? 'text' : 'password';
        togglePassword.textContent = shouldShow ? 'Ocultar' : 'Mostrar';
        togglePassword.setAttribute(
            'aria-label',
            shouldShow ? 'Ocultar contraseña' : 'Mostrar contraseña',
        );
        togglePassword.setAttribute('aria-pressed', String(shouldShow));
    }

    async function submitCredentials(event) {
        event.preventDefault();
        if (isBusy || !form.reportValidity()) return;

        const username = usernameInput.value.trim();
        const password = passwordInput.value;
        if (!username || !password.trim()) {
            if (!username) usernameInput.setAttribute('aria-invalid', 'true');
            if (!password.trim()) passwordInput.setAttribute('aria-invalid', 'true');
            showFeedback('Ingresa tu usuario y contraseña para continuar.');
            return;
        }

        usernameInput.value = username;
        showFeedback('');
        setBusy(true, 'Validando credenciales…');

        try {
            await login({ username, password });
            if (!isDisposed) {
                window.location.hash = '#/dashboard';
            }
        } catch (error) {
            if (!isDisposed) showFeedback(getErrorMessage(error));
        } finally {
            if (!isDisposed) setBusy(false);
        }
    }

    form.addEventListener('submit', submitCredentials);
    usernameInput.addEventListener('input', clearFieldError);
    passwordInput.addEventListener('input', clearFieldError);
    togglePassword.addEventListener('click', togglePasswordVisibility);
    usernameInput.disabled = false;
    passwordInput.disabled = false;
    togglePassword.disabled = false;
    submitButton.disabled = false;

    if (hasSession()) {
        setBusy(true, 'Verificando sesión…');
        showFeedback('Comprobando la sesión existente.', true);
        try {
            await getCurrentUser();
            if (!isDisposed) window.location.hash = '#/dashboard';
        } catch (error) {
            if (error.status === 401) {
                logout();
                showFeedback('Tu sesión venció. Ingresa nuevamente para continuar.');
            } else {
                showFeedback(
                    'No se pudo comprobar la sesión. Revisa la conexión e inténtalo de nuevo.',
                );
            }
        } finally {
            if (!isDisposed) setBusy(false);
        }
    }

    return () => {
        isDisposed = true;
        form.removeEventListener('submit', submitCredentials);
        usernameInput.removeEventListener('input', clearFieldError);
        passwordInput.removeEventListener('input', clearFieldError);
        togglePassword.removeEventListener('click', togglePasswordVisibility);
    };
}
