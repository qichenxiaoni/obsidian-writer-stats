
import type {
    MonthlyWritingSummary
} from "../src/core/MonthlyStatsService";

import type {
    FileRankingSummary,
    FileRankingService
} from "../src/core/FileRankingService";

import type {
    WritingTimeAnalysisService
} from "../src/core/WritingTimeAnalysisService";

import type {
    MonthlySupplementaryOptions
} from "../src/ui/MonthlySupplementarySection";

import {
    renderMonthlySupplementaryContent
} from "../src/ui/MonthlySupplementarySection";

import {
    renderWritingTimeSection
} from "../src/ui/WritingTimeSection";

import {
    renderFolderStatsSection
} from "../src/ui/FolderStatsSection";

import {
    renderFileRankingSection
} from "../src/ui/FileRankingSection";

import {
    FileWritingDetailModal
} from "../src/ui/FileWritingDetailModal";

jest.mock("../src/ui/WritingTimeSection", () => ({
    renderWritingTimeSection: jest.fn()
}));

jest.mock("../src/ui/FolderStatsSection", () => ({
    renderFolderStatsSection: jest.fn()
}));

jest.mock("../src/ui/FileRankingSection", () => ({
    renderFileRankingSection: jest.fn()
}));

jest.mock("../src/ui/FileWritingDetailModal", () => ({
    FileWritingDetailModal: jest.fn().mockImplementation(() => ({
        open: jest.fn()
    }))
}));

interface CreateOptions {
    cls?: string;
    text?: string;
}

class FakeElement {
    children: FakeElement[] = [];
    text = "";
    isConnected = true;

    readonly classes: string[];

    constructor(options: CreateOptions = {}) {
        this.classes = (options.cls ?? "")
            .split(" ")
            .filter(Boolean);

        this.text = options.text ?? "";
    }

    createDiv(options: CreateOptions = {}): FakeElement {
        const child = new FakeElement(options);
        this.children.push(child);
        return child;
    }

    empty(): void {
        this.children = [];
        this.text = "";
    }

    setText(value: string): void {
        this.children = [];
        this.text = value;
    }

    findByClass(cls: string): FakeElement | undefined {
        if (this.classes.includes(cls)) {
            return this;
        }

        for (const child of this.children) {
            const found = child.findByClass(cls);
            if (found) return found;
        }

        return undefined;
    }
}

const month = {
    startDate: "2026-11-01",
    endDate: "2026-11-18"
} as MonthlyWritingSummary;

const ranking: FileRankingSummary = {
    startDate: "2026-11-01",
    endDate: "2026-11-18",
    totalFiles: 1,
    files: [
        {
            filePath: "05 journal/a.md",
            added: 7,
            deleted: 0,
            net: 7,
            activeDays: 1
        }
    ]
};

function makeOptions(
    timeQuery: jest.Mock,
    rankingQuery: jest.Mock
): MonthlySupplementaryOptions {
    return {
        app: {} as never,

        writingTimeAnalysisService: {
            getSummary:
                timeQuery as WritingTimeAnalysisService["getSummary"]
        },

        fileRankingService: {
            getRanking:
                rankingQuery as FileRankingService["getRanking"]
        },

        fileWritingDetailService: {} as never,

        folderPath: "",
        folderSort: "added",
        rankingSort: "net",

        onFolderPathChange: jest.fn(),
        onFolderSortChange: jest.fn(),
        onRankingSortChange: jest.fn()
    };
}

/**
 * 等待当前异步任务中的 Promise 回调执行完成。
 *
 * 测试使用真实定时器，不使用 Jest fake timers。
 * 适用于本文件中立即 resolve/reject 的模拟请求。
 */
async function flush(): Promise<void> {
    await new Promise<void>(resolve => {
        setTimeout(resolve, 0);
    });
}

describe("MonthlySupplementarySection", () => {
    beforeEach(() => jest.clearAllMocks());

    test(
        "附属模块分别加载，文件夹和排行榜共用一次查询",
        async () => {
            const timeResult = {
                activeMs: 120000
            };

            const timeQuery = jest.fn()
                .mockResolvedValue(timeResult);

            const rankingQuery = jest.fn()
                .mockResolvedValue(ranking);

            const root = new FakeElement();

            renderMonthlySupplementaryContent(
                root as unknown as HTMLElement,
                month,
                () => true,
                makeOptions(timeQuery, rankingQuery)
            );

            await flush();

            expect(timeQuery).toHaveBeenCalledTimes(1);
            expect(timeQuery).toHaveBeenCalledWith(
                month.startDate,
                month.endDate
            );

            expect(rankingQuery).toHaveBeenCalledTimes(1);
            expect(rankingQuery).toHaveBeenCalledWith(
                month.startDate,
                month.endDate
            );

            expect(renderWritingTimeSection)
                .toHaveBeenCalledWith(
                    expect.anything(),
                    timeResult
                );

            expect(renderFolderStatsSection)
                .toHaveBeenCalledTimes(1);

            expect(renderFileRankingSection)
                .toHaveBeenCalledTimes(1);
        }
    );

    test(
        "文件夹导航与排序不重复查询，详情使用当前月份范围",
        async () => {
            const timeQuery = jest.fn()
                .mockResolvedValue({ activeMs: 0 });

            const rankingQuery = jest.fn()
                .mockResolvedValue(ranking);

            const options = makeOptions(
                timeQuery,
                rankingQuery
            );

            const root = new FakeElement();

            renderMonthlySupplementaryContent(
                root as unknown as HTMLElement,
                month,
                () => true,
                options
            );

            await flush();

            const firstFolder =
                jest.mocked(renderFolderStatsSection)
                    .mock.calls[0];

            firstFolder[4]("05 journal");

            expect(options.onFolderPathChange)
                .toHaveBeenCalledWith("05 journal");

            const secondFolder =
                jest.mocked(renderFolderStatsSection)
                    .mock.calls[1];

            expect(secondFolder[2])
                .toBe("05 journal");

            secondFolder[5]("deleted");

            expect(options.onFolderSortChange)
                .toHaveBeenCalledWith("deleted");

            expect(
                jest.mocked(renderFolderStatsSection)
                    .mock.calls[2][3]
            ).toBe("deleted");

            // 文件夹导航和排序不得重新读取历史数据
            expect(rankingQuery)
                .toHaveBeenCalledTimes(1);

            const fileArgs =
                jest.mocked(renderFileRankingSection)
                    .mock.calls[0];

            expect(fileArgs[3]).toBe("net");

            fileArgs[4]("added");

            expect(options.onRankingSortChange)
                .toHaveBeenCalledWith("added");

            fileArgs[5]("05 journal/a.md");

            expect(FileWritingDetailModal)
                .toHaveBeenCalledWith(
                    options.app,
                    options.fileWritingDetailService,
                    "05 journal/a.md",
                    month.startDate,
                    month.endDate
                );
        }
    );

    test(
        "月份过期后，较慢的结果不得继续渲染",
        async () => {
            let resolveTime!:
                (value: unknown) => void;

            let resolveRanking!:
                (value: FileRankingSummary) => void;

            const timeQuery = jest.fn(
                () => new Promise(resolve => {
                    resolveTime = resolve;
                })
            );

            const rankingQuery = jest.fn(
                () => new Promise(resolve => {
                    resolveRanking = resolve;
                })
            );

            const root = new FakeElement();

            let current = true;

            renderMonthlySupplementaryContent(
                root as unknown as HTMLElement,
                month,
                () => current,
                makeOptions(timeQuery, rankingQuery)
            );

            // 模拟用户已切换到其他月份
            current = false;

            resolveTime({ activeMs: 1000 });
            resolveRanking(ranking);

            await flush();

            expect(renderWritingTimeSection)
                .not.toHaveBeenCalled();

            expect(renderFolderStatsSection)
                .not.toHaveBeenCalled();

            expect(renderFileRankingSection)
                .not.toHaveBeenCalled();

            expect(FileWritingDetailModal)
                .not.toHaveBeenCalled();
        }
    );

    test(
        "写作时间失败不影响排行榜成功加载",
        async () => {
            const spy = jest.spyOn(
                console,
                "error"
            ).mockImplementation(() => { });

            try {
                const root = new FakeElement();

                renderMonthlySupplementaryContent(
                    root as unknown as HTMLElement,
                    month,
                    () => true,
                    makeOptions(
                        jest.fn().mockRejectedValue(
                            new Error("time failed")
                        ),
                        jest.fn().mockResolvedValue(ranking)
                    )
                );

                await flush();

                expect(renderFolderStatsSection)
                    .toHaveBeenCalledTimes(1);

                expect(renderFileRankingSection)
                    .toHaveBeenCalledTimes(1);

                expect(
                    root.findByClass(
                        "writer-stats-dashboard__writing-time-host"
                    )?.text
                ).toContain("写作时间分析加载失败");

                expect(spy).toHaveBeenCalledTimes(1);
            } finally {
                spy.mockRestore();
            }
        }
    );

    test(
        "排行榜失败不影响写作时间成功加载",
        async () => {
            const spy = jest.spyOn(
                console,
                "error"
            ).mockImplementation(() => { });

            try {
                const root = new FakeElement();

                renderMonthlySupplementaryContent(
                    root as unknown as HTMLElement,
                    month,
                    () => true,
                    makeOptions(
                        jest.fn().mockResolvedValue({
                            activeMs: 1000
                        }),
                        jest.fn().mockRejectedValue(
                            new Error("ranking failed")
                        )
                    )
                );

                await flush();

                // 写作时间分析应独立成功
                expect(renderWritingTimeSection)
                    .toHaveBeenCalledTimes(1);

                // 首先确认排行榜的 catch 分支已经执行
                expect(spy).toHaveBeenCalledWith(
                    "[Writer Stats] 文件夹/排行榜加载失败",
                    expect.any(Error)
                );

                // 再检查错误提示是否已经创建
                const errorElement = root.findByClass(
                    "writer-stats-dashboard__history-error"
                );

                expect(errorElement).toBeDefined();

                expect(errorElement?.text).toContain(
                    "文件夹统计与文件排行榜加载失败"
                );
            } finally {
                spy.mockRestore();
            }
        }
    );
});
