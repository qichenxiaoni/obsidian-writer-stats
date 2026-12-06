
export interface FakeElementOptions {
    cls?: string | string[];
    text?: string;
    attr?: Record<string, string>;
}

/** Minimal DOM test double for section renderers, not a browser DOM. */
export class FakeElement {
    readonly children: FakeElement[] = [];
    readonly classes = new Set<string>();
    readonly attrs: Record<string, string> = {};
    readonly listeners: Record<string, () => void> = {};
    readonly style = { width: "" };

    text: string;
    type = "";
    title = "";
    disabled = false;
    isConnected = true;

    readonly classList = {
        toggle: (name: string, force?: boolean): boolean => {
            const enabled = force ?? !this.classes.has(name);
            if (enabled) {
                this.addClass(name);
            } else {
                this.removeClass(name);
            }
            return enabled;
        }
    };

    constructor(options: FakeElementOptions = {}, readonly tag = "div") {
        const classes = typeof options.cls === "string"
            ? options.cls.split(/\s+/)
            : options.cls ?? [];

        classes.filter(Boolean).forEach(name => this.classes.add(name));
        Object.assign(this.attrs, options.attr ?? {});
        this.text = options.text ?? "";
    }

    createEl(tag: string, options: FakeElementOptions = {}): FakeElement {
        const child = new FakeElement(options, tag);
        this.children.push(child);
        return child;
    }

    createDiv(options: FakeElementOptions = {}): FakeElement {
        return this.createEl("div", options);
    }

    createSpan(options: FakeElementOptions = {}): FakeElement {
        return this.createEl("span", options);
    }

    setAttribute(name: string, value: string): void {
        this.attrs[name] = value;
    }

    setText(value: string): void {
        this.empty();
        this.text = value;
    }

    addClass(name: string): void {
        this.classes.add(name);
    }

    removeClass(name: string): void {
        this.classes.delete(name);
    }

    hasChildNodes(): boolean {
        return this.children.length > 0 || this.text.length > 0;
    }

    empty(): void {
        this.children.length = 0;
        this.text = "";
    }

    addEventListener(event: string, callback: () => void): void {
        this.listeners[event] = callback;
    }

    private findFirst(predicate: (node: FakeElement) => boolean): FakeElement | undefined {
        if (predicate(this)) return this;

        for (const child of this.children) {
            const found = child.findFirst(predicate);
            if (found) return found;
        }

        return undefined;
    }

    findByClass(name: string): FakeElement | undefined {
        return this.findFirst(node => node.classes.has(name));
    }

    findByText(text: string): FakeElement | undefined {
        return this.findFirst(node => node.text === text);
    }

    findByAria(label: string): FakeElement | undefined {
        return this.findFirst(node => node.attrs["aria-label"] === label);
    }

    findAll(name: string): FakeElement[] {
        return [
            ...(this.classes.has(name) ? [this] : []),
            ...this.children.flatMap(child => child.findAll(name))
        ];
    }

    find(name: string): FakeElement | undefined {
        return this.findByClass(name);
    }
}
