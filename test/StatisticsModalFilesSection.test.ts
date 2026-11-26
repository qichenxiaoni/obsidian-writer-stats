
import { EMPTY_COUNT_RESULT } from "../src/domain/CountResult";
import type { DailyFileActivity } from "../src/domain/DailyFileActivity";
import {
    renderStatisticsModalFilesSection,
    type StatisticsModalFilesOptions
} from "../src/ui/StatisticsModalFilesSection";

interface FakeOptions {
    cls?: string;
    text?: string;
}

class FakeElement {
    readonly children: FakeElement[] = [];
    readonly classes: Set<string>;
    readonly listeners: Record<string, () => void> = {};
    readonly text: string;

    constructor(options: FakeOptions = {}, readonly tag = "div") {
        this.classes = new Set((options.cls ?? "").split(" ").filter(Boolean));
        this.text = options.text ?? "";
    }

    createEl(tag: string, options: FakeOptions = {}): FakeElement {
        const child = new FakeElement(options, tag);
        this.children.push(child);
        return child;
    }

    createDiv(options: FakeOptions = {}): FakeElement {
        return this.createEl("div", options);
    }

    createSpan(options: FakeOptions = {}): FakeElement {
        return this.createEl("span", options);
    }

    addClass(cls: string): void {
        this.classes.add(cls);
    }

    addEventListener(event: string, listener: () => void): void {
        this.listeners[event] = listener;
    }

    findAll(cls: string): FakeElement[] {
        return [
            ...(this.classes.has(cls) ? [this] : []),
            ...this.children.flatMap(child => child.findAll(cls))
        ];
    }
}

function activity(path: string, added: number, deleted: number): DailyFileActivity {
    return {
        date: "2026-11-25",
        filePath: path,
        start: { ...EMPTY_COUNT_RESULT },
        added: { ...EMPTY_COUNT_RESULT, total: added },
        deleted: { ...EMPTY_COUNT_RESULT, total: deleted },
        net: { ...EMPTY_COUNT_RESULT, total: added - deleted }
    };
}

function render(options: Partial<StatisticsModalFilesOptions> = {}): FakeElement {
    const root = new FakeElement();
    renderStatisticsModalFilesSection(root as unknown as HTMLElement, {
        hasActiveFile: false,
        currentActivity: undefined,
        activities: [],
        resolveOpenFile: () => undefined,
        ...options
    });
    return root;
}

const prefix = "writer-stats-modal__";

function texts(root: FakeElement, cls: string): string[] {
    return root.findAll(prefix + cls).map(node => node.text);
}

describe("StatisticsModalFilesSection", () => {
    test("没有当前文件时仅显示今日文件空状态", () => {
        const root = render();
        expect(root.children.map(section => section.children[0].text))
            .toEqual(["今日文件"]);
        expect(texts(root, "empty")).toEqual(["今天还没有记录到写作活动"]);
    });

    test("当前文件无活动时保留独立的紧凑空状态", () => {
        const root = render({ hasActiveFile: true });
        expect(root.children.map(section => section.children[0].text))
            .toEqual(["当前文件", "今日文件"]);
        expect(texts(root, "empty--compact"))
            .toEqual(["当前文件今天暂无写作活动"]);
    });

    test("当前文件单独显示且不从今日列表中排除，保留传入顺序", () => {
        const a = activity("A.md", 30, 0);
        const b = activity("B.md", 10, 3);
        const root = render({
            hasActiveFile: true,
            currentActivity: b,
            activities: [a, b],
            resolveOpenFile: () => () => { }
        });
        expect(texts(root, "file-name")).toEqual(["B.md", "A.md", "B.md"]);
        const rows = root.findAll(prefix + "file");
        expect(rows.map(row => row.classes.has(prefix + "file-current")))
            .toEqual([true, false, false]);
    });

    test("指标名称及正负号、零值保持原有规则", () => {
        const root = render({
            activities: [activity("A.md", 20, 0), activity("B.md", 0, 4)]
        });
        expect(texts(root, "file-stat-label"))
            .toEqual(["新增", "删除", "净增长", "新增", "删除", "净增长"]);
        expect(texts(root, "file-stat-value"))
            .toEqual(["+20", "0", "+20", "+0", "-4", "-4"]);
    });

    test("存在的文件可点击且调用对应的打开动作", () => {
        const openA = jest.fn();
        const openB = jest.fn();
        const resolveOpenFile = jest.fn((path: string) => path === "A.md" ? openA : openB);
        const root = render({
            activities: [activity("A.md", 20, 0), activity("B.md", 10, 0)],
            resolveOpenFile
        });
        const links = root.findAll(prefix + "file-link");
        expect(links.map(link => link.tag)).toEqual(["button", "button"]);
        expect(resolveOpenFile.mock.calls).toEqual([["A.md"], ["B.md"]]);
        expect(openA).not.toHaveBeenCalled();
        links[1].listeners.click();
        expect(openA).not.toHaveBeenCalled();
        expect(openB).toHaveBeenCalledTimes(1);
    });

    test("已删除文件保留历史数据但没有可点击按钮", () => {
        const root = render({ activities: [activity("Deleted.md", 12, 2)] });
        expect(texts(root, "file-name")).toEqual(["Deleted.md"]);
        expect(texts(root, "file-missing")).toEqual(["已删除"]);
        expect(root.findAll(prefix + "file-link")).toHaveLength(0);
        expect(texts(root, "file-stat-value")).toEqual(["+12", "-2", "+10"]);
    });
});
