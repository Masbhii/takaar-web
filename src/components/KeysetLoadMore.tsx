interface KeysetLoadMoreProps {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
  itemCount: number;
}

export function KeysetLoadMore({
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  itemCount,
}: KeysetLoadMoreProps) {
  if (itemCount === 0) return null;

  return (
    <div className="flex items-center justify-between border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
      <span className="tabular-nums">Showing {itemCount} records</span>
      {hasNextPage ? (
        <button
          type="button"
          onClick={onLoadMore}
          disabled={isFetchingNextPage}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isFetchingNextPage ? 'Loading...' : 'Load more'}
        </button>
      ) : (
        <span>End of list</span>
      )}
    </div>
  );
}
