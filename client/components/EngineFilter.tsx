interface EngineFilterProps {
  value: string;
  matchCount: number;
  onChange: (value: string) => void;
}

export function EngineFilter({
  value,
  matchCount,
  onChange,
}: EngineFilterProps) {
  return (
    <div className="engine-filter">
      <input
        type="search"
        value={value}
        onInput={(e) => onChange((e.target as HTMLInputElement).value)}
        placeholder="サイト名で絞り込み（全タブ）"
        aria-label="全タブのサイトを名前で絞り込み"
        className="form-input"
      />
      <span className="engine-filter-count" role="status">
        {value.trim() ? `全タブから${matchCount}件` : ""}
      </span>
    </div>
  );
}
