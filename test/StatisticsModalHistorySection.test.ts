import type { DailyHistoryService } from "../src/core/DailyHistoryService";
import type { DailyHistorySummary } from "../src/domain/DailyHistorySummary";
import { renderTrendChartSection } from "../src/ui/TrendChartSection";
import { renderYearHeatmapSection } from "../src/ui/YearHeatmapSection";
import { renderStatisticsModalHistorySection } from "../src/ui/StatisticsModalHistorySection";

jest.mock("../src/ui/TrendChartSection", () => ({
    renderTrendChartSection: jest.fn()
}));
jest.mock("../src/ui/YearHeatmapSection", () => ({
    renderYearHeatmapSection: jest.fn()
}));

interface FakeOptions {
    cls?: string;
    text?: string;
}

class FakeElement {
    readonly children: FakeElement[] = [];
    readonly attrs: Record<string, string> = {};
    readonly listeners: Record<string, () => void> = {};
    readonly classes = new Set<string>();

    readonly classList = {
        toggle: (name: string, enable: boolean): void => {
            if (enable) {
                this.classes.add(name);
            } else {
                this.classes.delete(name);
            }
        }
    };

    text: string;

    constructor(options: FakeOptions = {}) {
        for (const cls of (options.cls ?? "").split(" ").filter(Boolean)) {
            this.classes.add(cls);
        }

        this.text = options.text ?? "";
    }

    createDiv(options: FakeOptions = {}): FakeElement {
        const child = new FakeElement(options);
        this.children.push(child);
        return child;
    }

    createEl(
        _tag: string,
        options: FakeOptions = {}
    ): FakeElement {
        return this.createDiv(options);
    }

    setAttribute(name: string, value: string): void {
        this.attrs[name] = value;
    }

    addEventListener(
        event: string,
        listener: () => void
    ): void {
        this.listeners[event] = listener;
    }

    empty(): void {
        this.children.length = 0;
    }

    findByText(text: string): FakeElement | undefined {
        if (this.text === text) return this;

        for (const child of this.children) {
            const found = child.findByText(text);
            if (found) return found;
        }

        return undefined;
    }

    findByClass(cls: string): FakeElement | undefined {
        if (this.classes.has(cls)) return this;

        for (const child of this.children) {
            const found = child.findByClass(cls);
            if (found) return found;
        }

        return undefined;
    }
}

function summary(
    start: string,
    end: string
): DailyHistorySummary {
    return {
        startDate: start,
        endDate: end,
        totalDays: 7,
        activeDays: 2,
        added: 20,
        deleted: 4,
        net: 16,
        writingStreak: 1,
        longesWritingStreak: 2,
        bestWritingDay: {
            date: end,
            added: 15
        },
        days: []
    };
}

function service(
    getRecentSummary: jest.Mock
): DailyHistoryService {
    return { getRecentSummary } as unknown as DailyHistoryService;
}

describe("StatisticsModalHistorySection", () => {
    test("首次显示 7 天摘要、六项指标，并载入最近一年热力图", async () => {
        const root = new FakeElement();

        const seven = summary(
            "2026-11-17",
            "2026-11-23"
        );

        const year = summary(
            "2025-11-24",
            "2026-11-23"
        );

        const getRecentSummary = jest.fn(
            (_date: string, days: number) => Promise.resolve(days === 365 ? year : seven)
        );

        const handle = renderStatisticsModalHistorySection(
            root as unknown as HTMLElement,
            "2026-11-23",
            service(getRecentSummary)
        );

        await handle.ready;

        expect(getRecentSummary.mock.calls).toEqual([
            ["2026-11-23", 7],
            ["2026-11-23", 365]
        ]);

        expect(root.findByText("7 天")?.classes.has("is-active")).toBe(true);

        expect(root.findByText("7 天")?.attrs["aria-pressed"]).toBe("true");

        expect(root.findByText("30 天")?.attrs["aria-pressed"]).toBe("false");

        expect(root.findByText("2026-11-17 ~ 2026-11-23")).toBeDefined();

        expect(root.findByText("+20")).toBeDefined();

        expect(root.findByText("+16")).toBeDefined();

        expect(root.findByText("2 / 7")).toBeDefined();

        expect(root.findByText("2026-11-23 · +15")).toBeDefined();

        expect(root.findByClass("writer-stats-modal__history-metric-value")).toBeDefined();

        expect(renderTrendChartSection).toHaveBeenCalledWith(
            expect.anything(),
            seven,
            { variant: "modal" }
        );

        expect(renderYearHeatmapSection).toHaveBeenCalledWith(
            expect.anything(),
            year,
            "最近一年"
        );
    });

    test("30 天切换立即更新按钮，后返回新摘要", async () => {
        const root = new FakeElement();

        const thirty = summary("2026-10-25", "2026-11-23");

        const getRecentSummary = jest.fn(
            (_date: string, days: number) =>
                Promise.resolve(
                    summary(
                        days === 30
                            ? "2026-10-25"
                            : "2026-11-17",
                        "2026-11-23"
                    )
                )
        );

        const handle = renderStatisticsModalHistorySection(
            root as unknown as HTMLElement,
            "2026-11-23",
            service(getRecentSummary)
        );

        await handle.ready;

        root.findByText("30 天")?.listeners.click();

        expect(root.findByText("30 天")?.classes.has("is-active")).toBe(true);

        expect(root.findByText("7 天")?.classes.has("is-active")).toBe(false);

        expect(root.findByText("30 天")?.attrs["aria-pressed"]).toBe("true");

        await Promise.resolve();

        expect(root.findByText(`${thirty.startDate} ~ ${thirty.endDate}`)).toBeDefined();

        expect(getRecentSummary).toHaveBeenLastCalledWith("2026-11-23", 30);
    });

    test("快速切换时过期的请求不能覆盖最新结果", async () => {
        const root = new FakeElement();

        const pending: Array<(value: DailyHistorySummary) => void> = [];

        const getRecentSummary = jest.fn(
            () => new Promise<DailyHistorySummary>(resolve => {
                pending.push(resolve);
            })
        );

        const handle = renderStatisticsModalHistorySection(
            root as unknown as HTMLElement,
            "2026-11-23",
            service(getRecentSummary)
        );

        root.findByText("30 天")?.listeners.click();

        root.findByText("7 天")?.listeners.click();

        pending[2](summary("2026-11-17", "2026-11-23"));

        await Promise.resolve();

        pending[1](summary("2026-10-25", "2026-11-23"));

        await Promise.resolve();

        expect(root.findByText("2026-11-17 ~ 2026-11-23")).toBeDefined();

        expect(root.findByText("2026-10-25 ~ 2026-11-23")).toBeUndefined();

        pending[0](summary("2026-11-17", "2026-11-23"));

        await Promise.resolve();
        await Promise.resolve();

        pending[3](summary("2025-11-24", "2026-11-23"));

        await handle.ready;

        expect(renderYearHeatmapSection).toHaveBeenCalledTimes(1);
    });

    test("销毁后不再渲染未完成的历史数据与年度热力图", async () => {
        const root = new FakeElement();

        const pending: Array<(value: DailyHistorySummary) => void> = [];

        const getRecentSummary = jest.fn(
            () => new Promise<DailyHistorySummary>(resolve => {
                pending.push(resolve);
            })
        );

        const handle = renderStatisticsModalHistorySection(
            root as unknown as HTMLElement,
            "2026-11-23",
            service(getRecentSummary)
        );

        handle.dispose();

        pending[0](summary("2026-11-17", "2026-11-23"));

        await handle.ready;

        expect(root.findByText("2026-11-17 ~ 2026-11-23")).toBeUndefined();

        expect(getRecentSummary).toHaveBeenCalledTimes(1);

        expect(renderYearHeatmapSection).not.toHaveBeenCalled();
    });

    test("切换失败在历史区显示错误，其他内容不被清空", async () => {
        const root = new FakeElement();

        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => { });

        const getRecentSummary = jest.fn(
            (_date: string, days: number) =>
                days === 30
                    ? Promise.reject(new Error("network"))
                    : Promise.resolve(
                        summary("2026-11-17", "2026-11-23")
                    )
        );

        try {
            const handle = renderStatisticsModalHistorySection(
                root as unknown as HTMLElement,
                "2026-11-23",
                service(getRecentSummary)
            );

            await handle.ready;

            root.findByText("30 天")?.listeners.click();

            await Promise.resolve();
            await Promise.resolve();

            expect(root.findByText("历史数据加载失败，请重试")?.classes.has(
                "writer-stats-modal__history-error"
            )).toBe(true);

            expect(root.findByText("历史摘要")).toBeDefined();

            expect(errorSpy).toHaveBeenCalledTimes(1);
        } finally {
            errorSpy.mockRestore();
        }
    });

    test("首次历史摘要失败时仍加载年度热力图，切换后可以恢复", async () => {
        const root = new FakeElement();
        const data = summary("2026-11-17", "2026-11-23");
        const getRecentSummary = jest.fn()
            .mockRejectedValueOnce(new Error("range failed"))
            .mockResolvedValue(data);
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => { });

        try {
            const handle = renderStatisticsModalHistorySection(
                root as unknown as HTMLElement,
                "2026-11-23",
                service(getRecentSummary)
            );

            await handle.ready;

            expect(root.findByClass("writer-stats-modal__history-error")?.text).toBe("历史数据加载失败，请重试");
            expect(renderYearHeatmapSection).toHaveBeenCalledTimes(1);

            root.findByText("30 天")?.listeners.click();

            await Promise.resolve();

            expect(root.findByClass("writer-stats-modal__history-error")).toBeUndefined();
            expect(root.findByText("2026-11-17 ~ 2026-11-23")).toBeDefined();
        } finally {
            errorSpy.mockRestore();
        }
    });

    test("年度热力图失败不清空已经渲染的历史摘要", async () => {
        const root = new FakeElement();
        const getRecentSummary = jest.fn()
            .mockResolvedValueOnce(summary("2026-11-17", "2026-11-23"))
            .mockRejectedValueOnce(new Error("year failed"));
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => { });

        try {
            const handle = renderStatisticsModalHistorySection(
                root as unknown as HTMLElement,
                "2026-11-23",
                service(getRecentSummary)
            );

            await handle.ready;

            expect(root.findByClass("writer-stats-modal__history-error")?.text).toBe("年度热力图加载失败");
            expect(root.findByText("2026-11-17 ~ 2026-11-23")).toBeDefined();
            expect(renderTrendChartSection).toHaveBeenCalledTimes(1);
            expect(renderYearHeatmapSection).not.toHaveBeenCalled();
        } finally {
            errorSpy.mockRestore();
        }
    });

    test("过期或已销毁的历史请求失败不会覆盖有效摘要", async () => {
        const root = new FakeElement();
        const data = summary("2026-11-17", "2026-11-23");

        let rejectOld!: (reason: unknown) => void;
        let rejectDisposed!: (reason: unknown) => void;

        const old = new Promise<DailyHistorySummary>(
            (_, reject) => { rejectOld = reject; }
        );
        const disposed = new Promise<DailyHistorySummary>(
            (_, reject) => { rejectDisposed = reject; }
        );
        const getRecentSummary = jest.fn()
            .mockResolvedValueOnce(data)
            .mockResolvedValueOnce(data)
            .mockReturnValueOnce(old)
            .mockResolvedValueOnce(data)
            .mockReturnValueOnce(disposed);
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => { });

        try {
            const handle = renderStatisticsModalHistorySection(
                root as unknown as HTMLElement,
                "2026-11-23",
                service(getRecentSummary)
            );

            await handle.ready;

            root.findByText("30 天")?.listeners.click();
            root.findByText("7 天")?.listeners.click();

            await Promise.resolve();

            rejectOld(new Error("stale range"));

            await Promise.resolve();

            expect(root.findByText("2026-11-17 ~ 2026-11-23")).toBeDefined();
            expect(root.findByClass("writer-stats-modal__history-error")).toBeUndefined();

            root.findByText("30 天")?.listeners.click();

            handle.dispose();

            rejectDisposed(new Error("disposed range"));

            await Promise.resolve();

            expect(root.findByClass("writer-stats-modal__history-error")).toBeUndefined();
            expect(errorSpy).not.toHaveBeenCalled();
        } finally {
            errorSpy.mockRestore();
        }
    });


    test("首次查询仍显示加载状态，成功后清除忙碌标记", async () => {
        const root = new FakeElement();

        const data = summary(
            "2026-11-17",
            "2026-11-23"
        );

        let resolveFirst!: (value: DailyHistorySummary) => void;

        const pending = new Promise<DailyHistorySummary>(resolve => {
            resolveFirst = resolve;
        });

        const getRecentSummary = jest.fn()
            .mockReturnValueOnce(pending)
            .mockResolvedValue(data);

        const handle = renderStatisticsModalHistorySection(
            root as unknown as HTMLElement,
            "2026-11-23",
            service(getRecentSummary)
        );

        const content = root.findByClass(
            "writer-stats-modal__history-content"
        )!;

        expect(content.attrs["aria-busy"]).toBe("true");

        expect(content.classes.has("is-refreshing")).toBe(false);

        expect(
            content.findByClass("writer-stats-modal__history-loading")
        ).toBeDefined();

        resolveFirst(data);

        await handle.ready;

        expect(content.attrs["aria-busy"]).toBe("false");

        expect(
            content.findByClass("writer-stats-modal__history-loading")
        ).toBeUndefined();

        expect(
            content.findByText("2026-11-17 ~ 2026-11-23")
        ).toBeDefined();
    });

    test("切换期间保留原 DOM，过期请求不能结束最新加载状态", async () => {
        const root = new FakeElement();

        const seven = summary(
            "2026-11-17",
            "2026-11-23"
        );

        const thirty = summary(
            "2026-10-25",
            "2026-11-23"
        );

        let resolveOld!: (value: DailyHistorySummary) => void;
        let resolveLatest!: (value: DailyHistorySummary) => void;

        const old = new Promise<DailyHistorySummary>(resolve => {
            resolveOld = resolve;
        });

        const latest = new Promise<DailyHistorySummary>(resolve => {
            resolveLatest = resolve;
        });

        const getRecentSummary = jest.fn()
            .mockResolvedValueOnce(seven)
            .mockResolvedValueOnce(seven)
            .mockReturnValueOnce(old)
            .mockReturnValueOnce(latest);

        const handle = renderStatisticsModalHistorySection(
            root as unknown as HTMLElement,
            "2026-11-23",
            service(getRecentSummary)
        );

        await handle.ready;

        const content = root.findByClass(
            "writer-stats-modal__history-content"
        )!;

        const originalChildren = [...content.children];

        const oldDate = content.findByText(
            "2026-11-17 ~ 2026-11-23"
        );

        expect(oldDate).toBeDefined();

        root.findByText("30 天")?.listeners.click();
        root.findByText("7 天")?.listeners.click();

        expect(content.attrs["aria-busy"]).toBe("true");

        expect(content.classes.has("is-refreshing")).toBe(true);

        expect(content.children).toHaveLength(originalChildren.length);

        originalChildren.forEach((child, index) => {
            expect(content.children[index]).toBe(child);
        });

        expect(
            content.findByClass("writer-stats-modal__history-loading")
        ).toBeUndefined();

        resolveOld(thirty);

        await Promise.resolve();

        expect(content.attrs["aria-busy"]).toBe("true");

        expect(content.classes.has("is-refreshing")).toBe(true);

        expect(
            content.findByText("2026-11-17 ~ 2026-11-23")
        ).toBe(oldDate);

        expect(
            content.findByText("2026-10-25 ~ 2026-11-23")
        ).toBeUndefined();

        resolveLatest(seven);

        await Promise.resolve();

        expect(content.attrs["aria-busy"]).toBe("false");

        expect(content.classes.has("is-refreshing")).toBe(false);

        expect(
            content.findByText("2026-11-17 ~ 2026-11-23")
        ).toBeDefined();

        expect(
            content.findByText("2026-11-17 ~ 2026-11-23")
        ).not.toBe(oldDate);

        expect(renderTrendChartSection).toHaveBeenCalledTimes(2);

        expect(renderYearHeatmapSection).toHaveBeenCalledTimes(1);
    });
});