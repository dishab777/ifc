"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ProductCard } from "@/components/ProductCard";
import { appendUniqueProducts, catalogueRequest } from "@/lib/infinite-products";
import type { Product } from "@/lib/types";

type Response = { products?: Product[]; hasMore?: boolean; error?: string };
type Props = { initialProducts: Product[]; initialHasMore: boolean; query: Record<string, string>; total: number; batchSize?: number };

function Skeletons() { return <div className="grid catalogue-skeletons" aria-label="Loading more products"><span /><span /><span /></div>; }

export function InfiniteProductGrid({ initialProducts, initialHasMore, query, total, batchSize = 24 }: Props) {
  const [products, setProducts] = useState(initialProducts);
  const [page, setPage] = useState(2);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const sentinel = useRef<HTMLDivElement | null>(null);
  const inFlight = useRef(false);

  const loadMore = useCallback(async () => {
    if (inFlight.current || loading || !hasMore) return;
    inFlight.current = true;
    setLoading(true);
    setError("");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(catalogueRequest(query, page, batchSize), { signal: controller.signal });
      const payload = await response.json().catch(() => ({})) as Response;
      if (!response.ok) throw new Error(payload.error || "We could not load more products. Please try again.");
      const next = payload.products || [];
      setProducts(current => appendUniqueProducts(current, next));
      setPage(current => current + 1);
      setHasMore(payload.hasMore === true && next.length > 0);
    } catch (reason) {
      setError(reason instanceof Error && reason.name === "AbortError" ? "Loading took too long. Please try again." : reason instanceof Error ? reason.message : "We could not load more products. Please try again.");
    } finally {
      window.clearTimeout(timeout);
      inFlight.current = false;
      setLoading(false);
    }
  }, [batchSize, hasMore, loading, page, query]);

  useEffect(() => {
    const target = sentinel.current;
    if (!target || !hasMore || error) return;
    const observer = new IntersectionObserver(entries => { if (entries[0]?.isIntersecting) void loadMore(); }, { rootMargin: "640px 0px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, [error, hasMore, loadMore]);

  if (!products.length && !hasMore) return <div className="empty">No products match these filters yet. <Link href="/catalogue">Clear filters</Link></div>;

  return <section aria-label="Product results">
    <div className="grid" style={{ marginTop: 20 }}>{products.map(product => <ProductCard product={product} key={product.id} />)}</div>
    {loading && <Skeletons />}
    <div className="catalogue-sentinel" ref={sentinel} aria-hidden="true" />
    {error && <div className="catalogue-load-error" role="alert"><span>{error}</span><button className="btn alt small" type="button" onClick={() => void loadMore()}>Retry</button></div>}
    {!hasMore && products.length > 0 && <p className="catalogue-end" role="status">You’ve reached the end of {total === products.length ? "the catalogue" : "the matching products"}.</p>}
  </section>;
}
