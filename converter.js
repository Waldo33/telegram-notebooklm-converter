// Конвертер Telegram → NotebookLM

class TelegramConverter {
    constructor() {
        this.deferredPrompt = null;
        this.registerServiceWorker();
        this.data = null;
        this.settings = {
            wordsPerFile: 50000,
            dateFormat: 'DD.MM.YYYY',
            includeDateTime: true,
            includeAuthor: true,
            includeReactions: true,
            includePolls: true,
            includeForwarded: true
        };
        
        this.initElements();
        this.attachEvents();
    }

    initElements() {
        this.dropzone = document.getElementById('dropzone');
        this.fileInput = document.getElementById('fileInput');
        this.convertBtn = document.getElementById('convertBtn');
        this.openNotebookBtn = document.getElementById('openNotebookBtn');
        this.installPrompt = document.getElementById('installPrompt');
        this.installBtn = document.getElementById('installBtn');
        this.dismissInstall = document.getElementById('dismissInstall');
        this.progress = document.getElementById('progress');
        this.progressFill = document.getElementById('progressFill');
        this.progressText = document.getElementById('progressText');
        this.errorEl = document.getElementById('error');
        this.selectedFile = document.getElementById('selectedFile');
        
        // Поля настроек
        this.wordsPerFileSelect = document.getElementById('wordsPerFile');
        this.dateFormatSelect = document.getElementById('dateFormat');
        this.includeDateTimeCheck = document.getElementById('includeDateTime');
        this.includeAuthorCheck = document.getElementById('includeAuthor');
        this.includeReactionsCheck = document.getElementById('includeReactions');
        this.includePollsCheck = document.getElementById('includePolls');
        this.includeForwardedCheck = document.getElementById('includeForwarded');
    }

    attachEvents() {
        // Drag & Drop
        this.dropzone.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.dropzone.classList.add('dragover');
        });

        this.dropzone.addEventListener('dragleave', () => {
            this.dropzone.classList.remove('dragover');
        });

        this.dropzone.addEventListener('drop', (e) => {
            e.preventDefault();
            this.dropzone.classList.remove('dragover');
            const file = e.dataTransfer.files[0];
            if (file) this.handleFile(file);
        });

        // File input
        this.fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) this.handleFile(file);
        });

        // Convert button
        this.convertBtn.addEventListener('click', () => this.convert());

        // Settings
        this.wordsPerFileSelect.addEventListener('change', (e) => {
            this.settings.wordsPerFile = parseInt(e.target.value);
        });

        this.dateFormatSelect.addEventListener('change', (e) => {
            this.settings.dateFormat = e.target.value;
        });

        this.includeDateTimeCheck.addEventListener('change', (e) => {
            this.settings.includeDateTime = e.target.checked;
        });

        this.includeAuthorCheck.addEventListener('change', (e) => {
            this.settings.includeAuthor = e.target.checked;
        });

        this.includeReactionsCheck.addEventListener('change', (e) => {
            this.settings.includeReactions = e.target.checked;
        });

        this.includePollsCheck.addEventListener('change', (e) => {
            this.settings.includePolls = e.target.checked;
        });

        this.includeForwardedCheck.addEventListener('change', (e) => {
            this.settings.includeForwarded = e.target.checked;
        });

        // Open NotebookLM
        this.openNotebookBtn.addEventListener('click', () => {
            window.open('https://notebooklm.google.com/', '_blank');
        });

        // Install app
        this.installBtn.addEventListener('click', () => {
            this.installApp();
        });

        this.dismissInstall.addEventListener('click', () => {
            this.installPrompt.classList.remove('show');
            localStorage.setItem('installDismissed', 'true');
        });

        // PWA install prompt
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            this.deferredPrompt = e;
            
            // Показываем промпт только если не был отклонён
            if (!localStorage.getItem('installDismissed')) {
                this.installPrompt.classList.add('show');
            }
        });

        // PWA installed
        window.addEventListener('appinstalled', () => {
            console.log('PWA установлено');
            this.installPrompt.classList.remove('show');
            this.deferredPrompt = null;
        });
    }

    async registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            try {
                const registration = await navigator.serviceWorker.register('./sw.js');
                console.log('Service Worker зарегистрирован:', registration.scope);

                // Проверка обновлений
                registration.addEventListener('updatefound', () => {
                    const newWorker = registration.installing;
                    newWorker.addEventListener('statechange', () => {
                        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                            console.log('Доступно обновление');
                            // Можно показать уведомление о обновлении
                        }
                    });
                });
            } catch (error) {
                console.error('Ошибка регистрации Service Worker:', error);
            }
        }
    }

    async installApp() {
        if (!this.deferredPrompt) {
            return;
        }

        this.deferredPrompt.prompt();
        const { outcome } = await this.deferredPrompt.userChoice;
        
        console.log(`Результат установки: ${outcome}`);
        this.deferredPrompt = null;
        this.installPrompt.classList.remove('show');
    }

    async handleFile(file) {
        if (!file.name.endsWith('.json')) {
            this.showError('Пожалуйста, выберите JSON файл');
            return;
        }

        this.showProgress('Загрузка файла...', 0);

        try {
            const text = await file.text();
            this.data = JSON.parse(text);
            
            if (!this.data.messages || !Array.isArray(this.data.messages)) {
                throw new Error('Неверный формат файла. Не найден массив messages.');
            }

            this.hideError();
            this.selectedFile.innerHTML = `<div class="filename">✅ ${file.name} (${this.data.messages.length} сообщений)</div>`;
            this.convertBtn.disabled = false;
            this.hideProgress();
        } catch (error) {
            this.showError('Ошибка чтения файла: ' + error.message);
            this.convertBtn.disabled = true;
        }
    }

    async convert() {
        if (!this.data) return;

        this.convertBtn.disabled = true;
        this.showProgress('Конвертация...', 0);

        try {
            const messages = this.data.messages;
            const chatName = this.data.name || 'Чат';
            
            // Фильтруем и форматируем сообщения
            const formattedMessages = [];
            
            for (let i = 0; i < messages.length; i++) {
                const msg = messages[i];
                
                // Обновляем прогресс
                if (i % 100 === 0) {
                    const percent = Math.floor((i / messages.length) * 50);
                    this.showProgress(`Обработка сообщений... (${i}/${messages.length})`, percent);
                    await this.sleep(0); // Позволяет UI обновиться
                }

                const formatted = this.formatMessage(msg);
                if (formatted) {
                    formattedMessages.push(formatted);
                }
            }

            // Разбиваем на файлы
            this.showProgress('Создание файлов...', 50);
            const files = this.splitIntoFiles(formattedMessages, chatName);

            // Скачиваем файлы
            this.showProgress('Скачивание файлов...', 75);
            await this.downloadFiles(files);

            this.showProgress('Готово! ✅', 100);
            setTimeout(() => {
                this.hideProgress();
                this.convertBtn.disabled = false;
            }, 2000);

        } catch (error) {
            this.showError('Ошибка конвертации: ' + error.message);
            this.convertBtn.disabled = false;
            this.hideProgress();
        }
    }

    formatMessage(msg) {
        // Пропускаем служебные сообщения
        if (msg.type !== 'message' || !msg.text) {
            return null;
        }

        let result = '';

        // Пересланное сообщение
        if (this.settings.includeForwarded && msg.forwarded_from) {
            result += `> Переслано от: ${msg.forwarded_from}\n\n`;
        }

        // Дата и время
        if (this.settings.includeDateTime && msg.date) {
            const date = this.formatDate(msg.date);
            result += `**${date}**\n\n`;
        }

        // Автор
        if (this.settings.includeAuthor && msg.from) {
            result += `**${msg.from}:**\n\n`;
        }

        // Текст сообщения
        const text = this.extractText(msg.text);
        result += text + '\n\n';

        // Опрос
        if (this.settings.includePolls && msg.poll) {
            result += this.formatPoll(msg.poll) + '\n\n';
        }

        // Реакции
        if (this.settings.includeReactions && msg.reactions && msg.reactions.length > 0) {
            const reactions = msg.reactions
                .map(r => `${r.emoji || r.reaction} (${r.count || 1})`)
                .join(' ');
            result += `Реакции: ${reactions}\n\n`;
        }

        result += '---\n\n';

        return result;
    }

    extractText(textData) {
        if (typeof textData === 'string') {
            return textData;
        }

        if (Array.isArray(textData)) {
            return textData.map(item => {
                if (typeof item === 'string') {
                    return item;
                }
                if (item.type === 'link') {
                    return `[${item.text}](${item.href || item.text})`;
                }
                if (item.type === 'mention' || item.type === 'hashtag') {
                    return item.text;
                }
                if (item.type === 'bold') {
                    return `**${item.text}**`;
                }
                if (item.type === 'italic') {
                    return `*${item.text}*`;
                }
                if (item.type === 'code') {
                    return `\`${item.text}\``;
                }
                if (item.type === 'pre') {
                    return `\n\`\`\`\n${item.text}\n\`\`\`\n`;
                }
                return item.text || '';
            }).join('');
        }

        return textData.text || '';
    }

    formatPoll(poll) {
        let result = '**Опрос:**\n\n';
        
        if (poll.question) {
            result += `**Вопрос:** ${poll.question}\n\n`;
        }

        if (poll.answers && Array.isArray(poll.answers)) {
            result += '**Варианты ответа:**\n\n';
            poll.answers.forEach((answer, index) => {
                const voters = answer.voters || 0;
                const percent = poll.total_voters ? 
                    Math.round((voters / poll.total_voters) * 100) : 0;
                result += `${index + 1}. ${answer.text} - ${voters} голосов (${percent}%)\n`;
            });
        }

        return result;
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');

        if (this.settings.dateFormat === 'YYYY-MM-DD') {
            return `${year}-${month}-${day} ${hours}:${minutes}`;
        }
        
        return `${day}.${month}.${year} ${hours}:${minutes}`;
    }

    splitIntoFiles(messages, chatName) {
        const files = [];
        let currentFile = '';
        let currentWordCount = 0;
        let fileIndex = 1;

        for (const msg of messages) {
            const wordCount = msg.split(/\s+/).length;

            if (currentWordCount + wordCount > this.settings.wordsPerFile && currentFile) {
                files.push({
                    name: `${this.sanitizeFilename(chatName)}_part${fileIndex}.md`,
                    content: currentFile
                });
                currentFile = '';
                currentWordCount = 0;
                fileIndex++;
            }

            currentFile += msg;
            currentWordCount += wordCount;
        }

        // Добавляем последний файл
        if (currentFile) {
            const filename = files.length === 0 ? 
                `${this.sanitizeFilename(chatName)}.md` :
                `${this.sanitizeFilename(chatName)}_part${fileIndex}.md`;
            
            files.push({
                name: filename,
                content: currentFile
            });
        }

        return files;
    }

    sanitizeFilename(name) {
        return name
            .replace(/[<>:"/\\|?*]/g, '_')
            .replace(/\s+/g, '_')
            .substring(0, 50);
    }

    async downloadFiles(files) {
        if (files.length === 1) {
            // Один файл - скачиваем напрямую
            this.downloadFile(files[0].name, files[0].content);
        } else {
            // Несколько файлов - создаём ZIP
            await this.downloadAsZip(files);
        }
    }

    downloadFile(filename, content) {
        const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    async downloadAsZip(files) {
        // Простая реализация ZIP без внешних библиотек
        // Для production лучше использовать JSZip
        
        // Пока скачиваем файлы по отдельности
        for (let i = 0; i < files.length; i++) {
            await this.sleep(100 * i); // Задержка между скачиваниями
            this.downloadFile(files[i].name, files[i].content);
        }
    }

    showProgress(text, percent) {
        this.progress.classList.add('show');
        this.progressText.textContent = text;
        this.progressFill.style.width = percent + '%';
    }

    hideProgress() {
        this.progress.classList.remove('show');
    }

    showError(message) {
        this.errorEl.textContent = message;
        this.errorEl.classList.add('show');
    }

    hideError() {
        this.errorEl.classList.remove('show');
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Инициализация
document.addEventListener('DOMContentLoaded', () => {
    new TelegramConverter();
});

