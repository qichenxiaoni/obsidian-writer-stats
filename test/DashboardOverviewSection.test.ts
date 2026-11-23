
import { EMPTY_COUNT_RESULT } from "../src/domain/CountResult";
import type { DailyOverview } from "../src/domain/DailyOverview";
import { renderDashboardOverview } from "../src/ui/DashboardOverviewSection";

interface FakeOptions {
    cls?: string;
    text?: string;
}

class FakeElement {
    readonly children: FakeElement[] = [];
    readonly classes: string[];
    readonly style: { width: string } = { width: "" };
    readonly tag: string;
    text: string;

    constructor(options: FakeOptions = {}, tag = "div") {
        this.classes = (options.cls ?? "")
            .split(" ")
            .filter(Boolean);

        this.text = options.text ?? "";
        this.tag = tag;
    }

    createDiv(options: FakeOptions = {}): FakeElement {
        const child = new FakeElement(options);
        this.children.push(child);
        return child;
    }

    createEl(tag: string, options: FakeOptions = {}): FakeElement {
        const child = new FakeElement(options, tag);
        this.children.push(child);
        return child;
    }

    findAll(cls: string): FakeElement[] {
        return [
            ...(this.classes.includes(cls) ? [this] : []),
            ...this.children.flatMap(child => child.findAll(cls))
        ];
    }

    find(cls: string): FakeElement | undefined {
        return this.findAll(cls)[0];
    }
}

function overview(
    added: number,
    deleted: number,
    net: number,
    activeFiles: number,
    progress: {
        current: number;
        goal: number;
        remaining: number;
        percentage: number;
        completed: boolean;
    }
): DailyOverview {
    return {
        summary: {
            date: "2026-11-22",
            added: { ...EMPTY_COUNT_RESULT, total: added },
            deleted: { ...EMPTY_COUNT_RESULT, total: deleted },
            net: { ...EMPTY_COUNT_RESULT, total: net },
            activeFiles
        },
        goal: progress
    };
}

const pendingGoal = {
    current: 40,
    goal: 100,
    remaining: 60,
    percentage: 40,
    completed: false
};

describe("DashboardOverviewSection 今日概览", () => {
    test("渲染日期、标题并返回可供后续模块使用的 content 容器", () => {
        const root = new FakeElement();

        const content = renderDashboardOverview(
            root as unknown as HTMLElement,
            "2026-11-22",
            overview(20, 3, 17, 2, pendingGoal)
        );

        expect(root.find("writer-stats-dashboard__title")?.tag)
            .toBe("h1");

        expect(root.find("writer-stats-dashboard__title")?.text)
            .toBe("Writer Stats");

        expect(root.find("writer-stats-dashboard__subtitle")?.text)
            .toBe("2026年11月22日 · 写作数据概览");

        expect(root.find("writer-stats-dashboard__section-title")?.text)
            .toBe("今天");

        expect(content)
            .toBe(root.find("writer-stats-dashboard__content"));

        expect(root.children.map(child => child.classes[0]))
            .toEqual([
                "writer-stats-dashboard__header",
                "writer-stats-dashboard__content"
            ]);
    });

    test("四张指标卡保留原有顺序、数值和说明文字", () => {
        const root = new FakeElement();

        renderDashboardOverview(
            root as unknown as HTMLElement,
            "2026-11-22",
            overview(20, 3, 17, 2, pendingGoal)
        );

        expect(
            root.findAll("writer-stats-dashboard__metric-label")
                .map(x => x.text)
        ).toEqual([
            "新增",
            "删除",
            "净增长",
            "活跃文件"
        ]);

        expect(
            root.findAll("writer-stats-dashboard__metric-value")
                .map(x => x.text)
        ).toEqual([
            "+20",
            "-3",
            "+17",
            "2"
        ]);

        expect(
            root.findAll("writer-stats-dashboard__metric-description")
                .map(x => x.text)
        ).toEqual([
            "今天写入的内容",
            "今天删除的内容",
            "新增减去删除",
            "今天有写作活动的文件"
        ]);
    });

    test("零删除显示 0，负净增长保留负号", () => {
        const root = new FakeElement();

        renderDashboardOverview(
            root as unknown as HTMLElement,
            "2026-11-22",
            overview(0, 0, -6, 0, pendingGoal)
        );

        expect(
            root.findAll("writer-stats-dashboard__metric-value")
                .map(x => x.text)
        ).toEqual([
            "+0",
            "0",
            "-6",
            "0"
        ]);
    });

    test("未完成目标保留精确进度与剩余字数", () => {
        const root = new FakeElement();

        renderDashboardOverview(
            root as unknown as HTMLElement,
            "2026-11-22",
            overview(40, 0, 40, 1, pendingGoal)
        );

        expect(root.find("writer-stats-dashboard__goal-count")?.text)
            .toBe("40 / 100");

        expect(root.find("writer-stats-dashboard__goal-percentage")?.text)
            .toBe("40%");

        expect(root.find("writer-stats-dashboard__goal-bar")?.style.width)
            .toBe("40%");

        expect(root.find("writer-stats-dashboard__goal-footer")?.text)
            .toBe("还差 60");
    });

    test("超过目标时展示真实完成率，但进度条最多为 100%", () => {
        const root = new FakeElement();

        renderDashboardOverview(
            root as unknown as HTMLElement,
            "2026-11-22",
            overview(135, 0, 135, 1, {
                current: 135,
                goal: 100,
                remaining: 0,
                percentage: 135,
                completed: true
            })
        );

        expect(root.find("writer-stats-dashboard__goal-count")?.text)
            .toBe("135 / 100");

        expect(root.find("writer-stats-dashboard__goal-percentage")?.text)
            .toBe("135%");

        expect(root.find("writer-stats-dashboard__goal-bar")?.style.width)
            .toBe("100%");

        expect(root.find("writer-stats-dashboard__goal-footer")?.text)
            .toBe("今日目标已完成 · 135%");
    });
});
