interface ProfileSelectorProps {
  currentProfile: string;
  onManageProfiles: () => void;
}

export function ProfileSelector({
  currentProfile,
  onManageProfiles,
}: ProfileSelectorProps) {
  return (
    <div className="profile-selector">
      <button
        className="profile-selector-button"
        onClick={onManageProfiles}
        aria-label="プロファイル管理"
      >
        <span className="profile-icon">👤</span>
        <span className="profile-name">{currentProfile}</span>
      </button>
    </div>
  );
}
