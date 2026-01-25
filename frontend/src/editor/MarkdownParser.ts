// Markdown 解析器 - 实时渲染加粗和斜体

// 将 Markdown 文本转换为 HTML（用于渲染）
export function markdownToHtml(markdown: string): string {
    // 按段落分割
    const paragraphs = markdown.split(/\n\n+/);

    return paragraphs.map(paragraph => {
        if (!paragraph.trim()) return '';

        // 处理段落内的 Markdown 语法
        let html = escapeHtml(paragraph);

        // 加粗 **text** 或 __text__
        html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
        html = html.replace(/__(.+?)__/g, '<strong>$1</strong>');

        // 斜体 *text* 或 _text_（注意不要匹配已被加粗的）
        html = html.replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, '<em>$1</em>');
        html = html.replace(/(?<!_)_(?!_)(.+?)(?<!_)_(?!_)/g, '<em>$1</em>');

        // 处理换行（单个换行变成 <br>）
        html = html.replace(/\n/g, '<br>');

        return `<p>${html}</p>`;
    }).filter(p => p).join('');
}

// 将 HTML 转换回 Markdown（用于保存）
export function htmlToMarkdown(html: string): string {
    // 创建临时 DOM 解析
    const temp = document.createElement('div');
    temp.innerHTML = html;

    let markdown = '';

    const processNode = (node: Node): string => {
        if (node.nodeType === Node.TEXT_NODE) {
            return node.textContent || '';
        }

        if (node.nodeType !== Node.ELEMENT_NODE) {
            return '';
        }

        const element = node as Element;
        const tagName = element.tagName.toLowerCase();

        // 获取子内容
        let content = '';
        node.childNodes.forEach(child => {
            content += processNode(child);
        });

        switch (tagName) {
            case 'strong':
            case 'b':
                return `**${content}**`;
            case 'em':
            case 'i':
                return `*${content}*`;
            case 'p':
                return content + '\n\n';
            case 'br':
                return '\n';
            case 'div':
                // 有些浏览器用 div 代替段落
                return content + '\n\n';
            default:
                return content;
        }
    };

    temp.childNodes.forEach(node => {
        markdown += processNode(node);
    });

    // 清理多余的换行
    return markdown.trim().replace(/\n{3,}/g, '\n\n');
}

// 转义 HTML 特殊字符
function escapeHtml(text: string): string {
    const map: Record<string, string> = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
    };
    return text.replace(/[&<>]/g, char => map[char] || char);
}

// 获取纯文本（用于字数统计）
export function getPlainText(html: string): string {
    const temp = document.createElement('div');
    temp.innerHTML = html;
    return temp.textContent || '';
}

// 检测光标是否在格式化文本中
export function isInFormat(selection: Selection, format: 'bold' | 'italic'): boolean {
    if (!selection.rangeCount) return false;

    const range = selection.getRangeAt(0);
    let node: Node | null = range.commonAncestorContainer;

    while (node && node !== document.body) {
        if (node.nodeType === Node.ELEMENT_NODE) {
            const element = node as Element;
            const tagName = element.tagName.toLowerCase();

            if (format === 'bold' && (tagName === 'strong' || tagName === 'b')) {
                return true;
            }
            if (format === 'italic' && (tagName === 'em' || tagName === 'i')) {
                return true;
            }
        }
        node = node.parentNode;
    }

    return false;
}
