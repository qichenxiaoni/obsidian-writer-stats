
import { EMPTY_COUNT_RESULT } from "../src/domain/CountResult";
import type { DailyOverview } from "../src/domain/DailyOverview";
import { GoalService } from "../src/core/GoalService";
import { renderStatisticsModalOverviewSection } from "../src/ui/StatisticsModalOverviewSection";

interface FakeOptions {
    cls?: string;
    text?: string;
}

class FakeElement {
    readonly children: FakeElement[] = [];
    readonly classes: string[];
    readonly style = { width: "" };
    readonly text: string;

    constructor(options: FakeOptions = {}, readonly tag = "div") {
        this.classes = (options.cls ?? "").split(" ").filter(Boolean);
        this.text = options.text ?? "";
    }

    createDiv(options: FakeOptions = {}): FakeElement {
        const child = new FakeElement(options);
        this.children.push(child);
        return child;
    }

    createSpan(options: FakeOptions = {}): FakeElement {
        const child = new FakeElement(options, "span");
        this.children.push(child);
        return child;
    }

    findAll(cls: string): FakeElement[] {
        return [
            ...(this.classes.includes(cls) ? [this] : []),
            ...this.children.flatMap(child => child.findAll(cls))
        ];
    }
}

const prefix = "writer-stats-modal__";

function render(
    added: number,
    deleted: number,
    activeFiles: number,
    target = 200
): FakeElement {
    const root = new FakeElement();
    const overview: DailyOverview = {
        summary: {
            date: "2026-11-26",
            added: { ...EMPTY_COUNT_RESULT, total: added },
            deleted: { ...EMPTY_COUNT_RESULT, total: deleted },
            net: { ...EMPTY_COUNT_RESULT, total: added - deleted },
            activeFiles
        },
        goal: new GoalService().calculte(added, target)
    };

    renderStatisticsModalOverviewSection(
        root as unknown as HTMLElement,
        "2026-11-26",
        overview
    );
    return root;
}

function find(root: FakeElement, cls: string): FakeElement | undefined {
    return root.findAll(prefix + cls)[0];
}

function texts(root: FakeElement, cls: string): string[] {
    return root.findAll(prefix + cls).map(node => node.text);
}

describe("StatisticsModalOverviewSection", () => {
    test("日期、摘要、目标保持原有根节点顺序", () => {
        const root = render(55, 5, 2);
        expect(root.children.map(node => node.classes[0])).toEqual([
            prefix + "date",
            prefix + "summary",
            prefix + "goal"
        ]);
        expect(find(root, "date")?.text).toBe("2026年11月26日");
        expect(find(root, "goal-title")?.text).toBe("今日目标");
    });

    test("四项指标使用正确卡片类名并保留顺序与数值", () => {
        const root = render(55, 5, 2);
        const cards = root.findAll(prefix + "metric");
        expect(cards).toHaveLength(4);
        expect(root.findAll(prefix + "mertic")).toHaveLength(0);
        expect(cards.map(card => card.children.map(node => node.classes[0])))
            .toEqual(Array.from({ length: 4 }, () => [
                prefix + "metric-label", prefix + "metric-value"
            ]));
        expect(texts(root, "metric-label"))
            .toEqual(["新增", "删除", "净增长", "活跃文件"]);
        expect(texts(root, "metric-value"))
            .toEqual(["+55", "-5", "+50", "2"]);
    });

    test("无活动时零值及目标进度正确", () => {
        const root = render(0, 0, 0);
        expect(texts(root, "metric-value")).toEqual(["+0", "0", "0", "0"]);
        expect(find(root, "goal-numbers")?.children[0].text).toBe("0 / 200");
        expect(find(root, "goal-percentage")?.text).toBe("0%");
        expect(find(root, "goal-bar")?.style.width).toBe("0%");
        expect(find(root, "goal-footer")?.text).toBe("还差 200");
    });

    test("仅删除时保留负净增长且目标不变为负值", () => {
        const root = render(0, 4, 1);
        expect(texts(root, "metric-value")).toEqual(["+0", "-4", "-4", "1"]);
        expect(find(root, "goal-percentage")?.text).toBe("0%");
        expect(find(root, "goal-bar")?.style.width).toBe("0%");
        expect(find(root, "goal-footer")?.text).toBe("还差 200");
    });

    test("未达标时保留原有四舍五入进度及剩余字数", () => {
        const root = render(55, 5, 2);
        expect(find(root, "goal-numbers")?.children[0].text).toBe("55 / 200");
        expect(find(root, "goal-percentage")?.text).toBe("28%");
        expect(find(root, "goal-bar")?.style.width).toBe("28%");
        expect(find(root, "goal-footer")?.text).toBe("还差 145");
    });

    test("恰好达标时显示100%和完成提示", () => {
        const root = render(200, 5, 2);
        expect(find(root, "goal-percentage")?.text).toBe("100%");
        expect(find(root, "goal-bar")?.style.width).toBe("100%");
        expect(find(root, "goal-footer")?.text).toBe("今日目标已完成 · 100%");
    });

    test("超额达标时保留实际比例而进度条封顶", () => {
        const root = render(270, 5, 2);
        expect(find(root, "goal-numbers")?.children[0].text).toBe("270 / 200");
        expect(find(root, "goal-percentage")?.text).toBe("135%");
        expect(find(root, "goal-bar")?.style.width).toBe("100%");
        expect(find(root, "goal-footer")?.text).toBe("今日目标已完成 · 135%");
    });
});
