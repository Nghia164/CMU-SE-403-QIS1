import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "./api";
import { readJSON, writeJSON } from "./storage";

export interface Loaded<T> {
  data: T | null;
  /** Lỗi của lần tải gần nhất; vẫn giữ `data` cũ để người dùng xem tiếp khi mất mạng. */
  error: string;
  loading: boolean;
  refreshing: boolean;
  /** `data` đang là bản lưu từ lần trước (chưa tải mới được). */
  stale: boolean;
  reload(): Promise<void>;
  /** Kéo để làm mới. */
  refresh(): Promise<void>;
  setData(v: T | null | ((cur: T | null) => T | null)): void;
}

/**
 * Tải dữ liệu cho màn hình: trạng thái đang tải/lỗi/làm mới, tải lại khi màn hình được focus (quay lại từ màn khác),
 * và tùy chọn `cacheKey` để hiện bản lưu lần trước ngay khi mở (xem được khi mất mạng).
 */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[], opts: { cacheKey?: string; focus?: boolean } = {}): Loaded<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stale, setStale] = useState(false);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0); // chỉ nhận kết quả của lần gọi mới nhất
  const have = useRef(false);
  const { cacheKey, focus = true } = opts;

  const run = useCallback(async () => {
    const my = ++seq.current;
    try {
      const v = await fnRef.current();
      if (my !== seq.current) return;
      have.current = true;
      setData(v);
      setError("");
      setStale(false);
      if (cacheKey) void writeJSON(cacheKey, v);
    } catch (e) {
      if (my !== seq.current) return;
      setError(errorMessage(e));
      if (have.current) setStale(true);
    } finally {
      if (my === seq.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [cacheKey]);

  // Đổi tham số (tìm kiếm, bộ lọc...) thì tải lại từ đầu, giữ dữ liệu cũ trong lúc chờ.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    let live = true;
    setLoading(true);
    (async () => {
      if (cacheKey && !have.current) {
        const cached = await readJSON<T>(cacheKey);
        if (live && cached && !have.current) {
          have.current = true;
          setData(cached);
          setStale(true);
        }
      }
      if (live) await run();
    })();
    return () => {
      live = false;
    };
  }, deps);

  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      if (focus) void run();
    }, [run, focus]),
  );

  return {
    data, error, loading, refreshing, stale,
    reload: run,
    refresh: async () => {
      setRefreshing(true);
      await run();
    },
    setData,
  };
}
