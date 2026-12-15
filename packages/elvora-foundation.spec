Name: elvora-foundation
Version: 0.1.0
Release: 1%{?dist}
Summary: Elvora OS foundation configuration
License: LicenseRef-Elvora-Undetermined
BuildArch: noarch
Source0: elvora-foundation-%{version}.tar.gz
%description
Development-only foundation configuration. Not approved for distribution.
%prep
%autosetup
%build
%install
install -Dpm 0644 fedora-base.env %{buildroot}%{_datadir}/elvora/fedora-base.env
%check
grep -qx 'FEDORA_RELEASE=45' fedora-base.env
%files
%{_datadir}/elvora/fedora-base.env
