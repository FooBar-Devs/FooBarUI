declare global {
	// one line of a release in the version history dialog
	type VersionChange = {
		type: 'new' | 'fix' | 'improvement';
		text: string | ({ hr: string } & Partial<Record<'en', string>>); // Croatian required, other languages fall back to it
		dev?: boolean;   // only shown in development builds (default false)
		version?: string; // the earlier version of the release it came with (left out: the release's newest one)
	};

	// one git commit of a release, as git has it
	type VersionCommit = {
		version?: string;   // the app version of this commit (every commit has its own)
		hash: string;       // short hash
		date: string;       // 'YYYY-MM-DD' (author date)
		message?: string;   // the commit subject (left out when it is not for the app's users)
	};

	// a release: version number, day, commits, changes
	type VersionEntry = {
		version: string;           // the version of its newest commit
		date: string;              // 'YYYY-MM-DD' (the day of its last commit; 'YYYY-MM' still works), formatted by releaseDate
		commits?: VersionCommit[]; // the release's commits, oldest first
		changes: VersionChange[];
	};
}

export {};
