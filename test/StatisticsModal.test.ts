
import { App, Notice, TFile } from "obsidian";
import type { DailyStatsService } from "../src/core/DailyStatsService";
import type { DailyOverviewService } from "../src/core/DailyOverviewService";
import type { DailyHistoryService } from "../src/core/DailyHistoryService";
import type { DailyOverview } from "../src/domain/DailyOverview";
import { EMPTY_COUNT_RESULT } from "../src/domain/CountResult";
import { GoalService } from "../src/core/GoalService";
import { StatisticsModal } from "../src/ui/StatisticsModal";
import { renderStatisticsModalOverviewSection } from "../src/ui/StatisticsModalOverviewSection";
import { renderStatisticsModalHistorySection } from "../src/ui/StatisticsModalHistorySection";
import { renderStatisticsModalFilesSection } from "../src/ui/StatisticsModalFilesSection";

jest.mock("obsidian", () => ({
    TFile: class {},
    Notice: jest.fn(),
    Modal: class {
        readonly contentEl = {
            empty: jest.fn(),
            createDiv: jest.fn()
        };
        readonly titleEl = { setText: jest.fn() };
        readonly containerEl = { addClass: jest.fn() };
        constructor(readonly app: App) {}
        close(): void {}
    }
}), { virtual: true });

jest.mock("../src/ui/StatisticsModalOverviewSection", () => ({
    renderStatisticsModalOverviewSection: jest.fn()
}));

jest.mock("../src/ui/StatisticsModalHistorySection", () => ({
    renderStatisticsModalHistorySection: jest.fn()
}));

jest.mock("../src/ui/StatisticsModalFilesSection", () => ({
    renderStatisticsModalFilesSection: jest.fn()
}));

function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (reason: unknown) => void;

    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });

    return { promise, resolve, reject };
}

function flush(): Promise<void> {
    return new Promise(resolve => setImmediate(resolve));
}

function overview(added = 0): DailyOverview {
    return {
        summary: {
            date: "2026-11-29",
            added: { ...EMPTY_COUNT_RESULT, total: added },
            deleted: { ...EMPTY_COUNT_RESULT },
            net: { ...EMPTY_COUNT_RESULT, total: added },
            activeFiles: added > 0 ? 1 : 0
        },
        goal: new GoalService().calculate(added, 200)
    };
}

const renderOverview = jest.mocked(renderStatisticsModalOverviewSection);
const renderHistory = jest.mocked(renderStatisticsModalHistorySection);
const renderFiles = jest.mocked(renderStatisticsModalFilesSection);

function setup() {
    const file = Object.assign(
        Object.create(TFile.prototype) as TFile,
        { path: "A.md" }
    );

    const openFile = jest.fn<Promise<void>, [TFile]>()
        .mockResolvedValue(undefined);

    const getLeaf = jest.fn(() => ({ openFile }));

    const app = {
        workspace: { getActiveFile: () => file, getLeaf },
        vault: { getAbstractFileByPath: () => file }
    } as unknown as App;

    const getOverview = jest.fn<Promise<DailyOverview>, [string]>()
        .mockResolvedValue(overview());

    const statsService = {
        getActivities: jest.fn().mockResolvedValue([]),
        getFileActivity: jest.fn().mockResolvedValue(undefined)
    } as unknown as DailyStatsService;

    const modal = new StatisticsModal(
        app,
        statsService,
        { getOverview } as unknown as DailyOverviewService,
        {} as DailyHistoryService,
        "2026-11-29"
    );

    const close = jest.spyOn(modal, "close");
    close.mockImplementation(() => modal.onClose());

    return { modal, getOverview, openFile, getLeaf, close, file };
}

function historyHandle(ready: Promise<void> = Promise.resolve()) {
    return { ready, dispose: jest.fn() };
}

function fileAction(): () => void {
    const calls = renderFiles.mock.calls;

    const action =
        calls[calls.length - 1][1].resolveOpenFile("A.md");

    if (!action) throw new Error("缺少文件打开动作");

    return action;
}

beforeEach(() => {
    jest.resetAllMocks();

    renderHistory.mockImplementation(() => historyHandle());

    jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

describe("StatisticsModal 生命周期", () => {

    test("正常打开按顺序渲染，并在关闭时释放历史模块", async () => {
        const { modal } = setup();

        const handle = historyHandle();
        renderHistory.mockReturnValueOnce(handle);

        modal.onOpen();
        await flush();

        expect(renderOverview).toHaveBeenCalledTimes(1);
        expect(renderHistory).toHaveBeenCalledTimes(1);
        expect(renderFiles).toHaveBeenCalledTimes(1);

        expect(renderOverview.mock.invocationCallOrder[0])
            .toBeLessThan(renderHistory.mock.invocationCallOrder[0]);

        expect(renderHistory.mock.invocationCallOrder[0])
            .toBeLessThan(renderFiles.mock.invocationCallOrder[0]);

        modal.onClose();

        expect(handle.dispose).toHaveBeenCalledTimes(1);
        expect(modal.contentEl.empty).toHaveBeenCalledTimes(2);
    });

    test("关闭后旧查询成功不再渲染", async () => {
        const { modal, getOverview } = setup();

        const pending = deferred<DailyOverview>();

        getOverview.mockReturnValueOnce(pending.promise);

        modal.onOpen();
        modal.onClose();

        pending.resolve(overview(10));

        await flush();

        expect(renderOverview).not.toHaveBeenCalled();
        expect(renderHistory).not.toHaveBeenCalled();
        expect(renderFiles).not.toHaveBeenCalled();
    });

    test("关闭后旧查询失败不再写入错误状态", async () => {
        const { modal, getOverview } = setup();

        const pending = deferred<DailyOverview>();

        getOverview.mockReturnValueOnce(pending.promise);

        modal.onOpen();
        modal.onClose();

        pending.reject(new Error("old query"));

        await flush();

        expect(modal.contentEl.empty).toHaveBeenCalledTimes(2);
        expect(modal.contentEl.createDiv).not.toHaveBeenCalled();
        expect(console.error).not.toHaveBeenCalled();
    });

    test("重新打开后旧查询失败不能清空新界面", async () => {
        const { modal, getOverview } = setup();

        const pending = deferred<DailyOverview>();

        getOverview.mockReturnValueOnce(pending.promise);

        modal.onOpen();
        modal.onClose();
        modal.onOpen();

        await flush();

        const newHandle = renderHistory.mock.results[0].value;

        pending.reject(new Error("old query"));

        await flush();

        expect(renderFiles).toHaveBeenCalledTimes(1);
        expect(modal.contentEl.empty).toHaveBeenCalledTimes(3);
        expect(modal.contentEl.createDiv).not.toHaveBeenCalled();
        expect(newHandle.dispose).not.toHaveBeenCalled();
    });

    test("当前查询失败正常显示错误，重新打开可以恢复", async () => {
        const { modal, getOverview } = setup();

        const error = new Error("current query");

        getOverview.mockRejectedValueOnce(error);

        modal.onOpen();

        await flush();

        expect(modal.contentEl.createDiv).toHaveBeenCalledWith({
            cls: "writer-stats-modal__empty",
            text: "统计数据加载失败"
        });

        expect(console.error).toHaveBeenCalledWith(
            "[Writer Stats] Failed to render statistics modal",
            error
        );

        modal.onClose();
        modal.onOpen();

        await flush();

        expect(renderFiles).toHaveBeenCalledTimes(1);
    });

    test("等待历史模块期间关闭，旧历史完成后不渲染文件列表", async () => {
        const { modal } = setup();

        const pending = deferred<void>();

        const handle = historyHandle(pending.promise);

        renderHistory.mockReturnValueOnce(handle);

        modal.onOpen();

        await flush();

        expect(renderHistory).toHaveBeenCalledTimes(1);

        modal.onClose();

        pending.resolve(undefined);

        await flush();

        expect(handle.dispose).toHaveBeenCalledTimes(1);
        expect(renderFiles).not.toHaveBeenCalled();
    });

    test("旧历史 ready 拒绝不能清空重新打开后的界面", async () => {
        const { modal } = setup();

        const pending = deferred<void>();

        const handle = historyHandle(pending.promise);

        renderHistory.mockReturnValueOnce(handle);

        modal.onOpen();

        await flush();

        modal.onClose();
        modal.onOpen();

        await flush();

        const newHandle = renderHistory.mock.results[1].value;

        pending.reject(new Error("old history"));

        await flush();

        expect(handle.dispose).toHaveBeenCalledTimes(1);
        expect(newHandle.dispose).not.toHaveBeenCalled();
        expect(renderFiles).toHaveBeenCalledTimes(1);
        expect(modal.contentEl.createDiv).not.toHaveBeenCalled();
        expect(modal.contentEl.empty).toHaveBeenCalledTimes(3);
    });

    test("当前历史 ready 意外拒绝时释放模块并显示错误", async () => {
        const { modal } = setup();

        const pending = deferred<void>();

        const handle = historyHandle(pending.promise);

        renderHistory.mockReturnValueOnce(handle);

        modal.onOpen();

        await flush();

        pending.reject(new Error("current history"));

        await flush();

        expect(handle.dispose).toHaveBeenCalledTimes(1);

        expect(modal.contentEl.createDiv).toHaveBeenCalledWith({
            cls: "writer-stats-modal__empty",
            text: "统计数据加载失败"
        });

        expect(renderFiles).not.toHaveBeenCalled();

        modal.onClose();

        expect(handle.dispose).toHaveBeenCalledTimes(1);
    });

    test("当前文件打开成功仍然关闭弹窗", async () => {
        const { modal, openFile, close, file } = setup();

        modal.onOpen();

        await flush();

        fileAction()();

        await flush();

        expect(openFile).toHaveBeenCalledWith(file);
        expect(close).toHaveBeenCalledTimes(1);
    });

    test("旧文件打开完成不关闭新弹窗，旧回调再次触发也无效", async () => {
        const { modal, openFile, close } = setup();

        const pending = deferred<void>();

        openFile.mockReturnValueOnce(pending.promise);

        modal.onOpen();

        await flush();

        const action = fileAction();

        action();

        modal.onClose();
        modal.onOpen();

        await flush();

        pending.resolve(undefined);

        await flush();

        action();

        await flush();

        expect(openFile).toHaveBeenCalledTimes(1);
        expect(close).not.toHaveBeenCalled();
    });

    test("当前文件打开失败保留弹窗并提示，旧请求失败不提示", async () => {
        const { modal, openFile, close } = setup();

        const error = new Error("open failed");

        openFile.mockRejectedValueOnce(error);

        modal.onOpen();

        await flush();

        fileAction()();

        await flush();

        expect(Notice).toHaveBeenCalledWith(
            "打开笔记失败，请重试"
        );

        expect(console.error).toHaveBeenCalledWith(
            "[Writer Stats] Failed to open file",
            error
        );

        expect(close).not.toHaveBeenCalled();

        const pending = deferred<void>();

        openFile.mockReturnValueOnce(pending.promise);

        fileAction()();

        modal.onClose();
        modal.onOpen();

        await flush();

        pending.reject(new Error("old open"));

        await flush();

        expect(Notice).toHaveBeenCalledTimes(1);
        expect(console.error).toHaveBeenCalledTimes(1);
        expect(close).not.toHaveBeenCalled();
    });
});
