// 自定义模态框组件

export interface ModalOptions {
    title: string;
    type: 'input' | 'confirm';
    placeholder?: string;
    defaultValue?: string;
    confirmText?: string;
    cancelText?: string;
    message?: string;
}

export interface ModalResult {
    confirmed: boolean;
    value?: string;
}

class ModalManager {
    private overlay: HTMLElement | null = null;
    private modal: HTMLElement | null = null;
    private resolvePromise: ((result: ModalResult) => void) | null = null;

    constructor() {
        this.createElements();
        this.setupEventListeners();
    }

    private createElements() {
        // 创建遮罩层
        this.overlay = document.createElement('div');
        this.overlay.className = 'modal-overlay hidden';

        // 创建模态框
        this.modal = document.createElement('div');
        this.modal.className = 'modal';

        this.overlay.appendChild(this.modal);
        document.body.appendChild(this.overlay);
    }

    private setupEventListeners() {
        // 点击遮罩关闭
        this.overlay?.addEventListener('click', (e) => {
            if (e.target === this.overlay) {
                this.close(false);
            }
        });

        // ESC 关闭
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !this.overlay?.classList.contains('hidden')) {
                this.close(false);
            }
        });
    }

    show(options: ModalOptions): Promise<ModalResult> {
        return new Promise((resolve) => {
            this.resolvePromise = resolve;

            if (!this.modal) return;

            const isInput = options.type === 'input';

            this.modal.innerHTML = `
                <div class="modal-header">
                    <span class="modal-title">${options.title}</span>
                </div>
                <div class="modal-body">
                    ${isInput
                        ? `<input type="text" class="modal-input" placeholder="${options.placeholder || ''}" value="${options.defaultValue || ''}" />`
                        : `<p class="modal-message">${options.message || ''}</p>`
                    }
                </div>
                <div class="modal-footer">
                    <button class="modal-btn modal-btn-cancel">${options.cancelText || '取消'}</button>
                    <button class="modal-btn modal-btn-confirm">${options.confirmText || '确定'}</button>
                </div>
            `;

            // 绑定按钮事件
            const cancelBtn = this.modal.querySelector('.modal-btn-cancel');
            const confirmBtn = this.modal.querySelector('.modal-btn-confirm');
            const input = this.modal.querySelector('.modal-input') as HTMLInputElement;

            cancelBtn?.addEventListener('click', () => this.close(false));
            confirmBtn?.addEventListener('click', () => this.close(true, input?.value));

            // Enter 确认
            if (input) {
                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') {
                        this.close(true, input.value);
                    }
                });
            }

            // 显示模态框
            this.overlay?.classList.remove('hidden');

            // 聚焦输入框
            if (input) {
                setTimeout(() => input.focus(), 50);
            }
        });
    }

    private close(confirmed: boolean, value?: string) {
        this.overlay?.classList.add('hidden');
        if (this.resolvePromise) {
            this.resolvePromise({ confirmed, value });
            this.resolvePromise = null;
        }
    }
}

// 单例
let modalInstance: ModalManager | null = null;

export function getModal(): ModalManager {
    if (!modalInstance) {
        modalInstance = new ModalManager();
    }
    return modalInstance;
}

// 便捷方法
export async function showInputModal(title: string, placeholder?: string, defaultValue?: string): Promise<string | null> {
    const result = await getModal().show({
        type: 'input',
        title,
        placeholder,
        defaultValue
    });
    return result.confirmed ? (result.value || '') : null;
}

export async function showConfirmModal(title: string, message: string): Promise<boolean> {
    const result = await getModal().show({
        type: 'confirm',
        title,
        message
    });
    return result.confirmed;
}