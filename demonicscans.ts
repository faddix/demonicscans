/// <reference path="./manga-provider.d.ts" />

class Provider {
    private api = "https://demonicscans.org"
    getSettings(): Settings {
        return {
            supportsMultiLanguage: false,
            supportsMultiScanlator: false,
        }
    }

    async fetchWithHeaders(url: string) {
        return fetch(url, {
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                "Referer": this.api,
            }
        })
    }

    async search(opts: QueryOptions): Promise<SearchResult[]> {
        const url = `${this.api}/search.php?manga=${encodeURIComponent(opts.query)}`;

        try {
            const response = await this.fetchWithHeaders(url);
            if (!response.ok) {
                return [];
            }

            const html = await response.text();
            const results: SearchResult[] = [];

            // Parse manga cards
            const mangaRegex = /<a[^>]+href="\/manga\/([^"]+)"[^>]*>[\s\S]*?<img[^>]+src="([^"]+)"[^>]*>[\s\S]*?<div[^>]*>([^<]+)<\/div>/gi;
            let match;
            let matchCount = 0;

            while ((match = mangaRegex.exec(html)) !== null) {
                matchCount++;
                const id = match[1];
                const image = match[2].startsWith('http') ? match[2] : `${this.api}${match[2]}`;
                const title = match[3].trim();

                if (id && title) {
                    results.push({
                        id,
                        title,
                        image,
                    });
                }
            }

            return results;
        } catch (e) {
            return [];
        }
    }
    
    async findChapters(mangaId: string): Promise<ChapterDetails[]> {
        const url = `${this.api}/manga/${mangaId}`;
        
        try {
            const response = await this.fetchWithHeaders(url);
            if (!response.ok) {
                return [];
            }
            
            const html = await response.text();
            const chapters: ChapterDetails[] = [];

            // Parse chapter list
            const chapterRegex = /<a[^>]+href="(\/chaptered\.php\?manga=[^&]+&chapter=([^"]+))"[^>]+title="([^"]+)"[^>]*>/gi;
            let match;
            let index = 0;
            const seen = new Set<string>();
            let matchCount = 0;

            while ((match = chapterRegex.exec(html)) !== null) {
                matchCount++;
                const chapterUrl = `${this.api}${match[1]}`;
                const chapterNum = match[2];
                const chapterTitle = `Chapter ${chapterNum}`;

                if (!seen.has(chapterNum)) {
                    seen.add(chapterNum);
                    chapters.unshift({
                        id: chapterUrl,
                        url: chapterUrl,
                        title: chapterTitle,
                        chapter: chapterNum,
                        index: index++,
                        language: "en",
                        scanlator: "Demonic Scans"
                    });
                }
            }

            return chapters;
        } catch (e) {
            return [];
        }
    }

    async findChapterPages(chapterId: string): Promise<ChapterPage[]> {
        try {
            const response = await this.fetchWithHeaders(chapterId);
            if (!response.ok) {
                return [];
            }
            
            const html = await response.text();
            const pages: ChapterPage[] = [];

            // Parse pages using onerror attribute for source-agnostic parsing
            const pageRegex = /<img[^>]+onerror="tryAgain\(this\)"[^>]+src="([^"]+)"/gi;
            let match;
            let index = 0;

            while ((match = pageRegex.exec(html)) !== null) {
                const pageUrl = match[1];
                pages.push({
                    url: pageUrl,
                    index: index++,
                    headers: {
                        "Referer": chapterId,
                        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
                    }
                });
            }

            return pages;
        } catch (e) {
            return [];
        }
    }
}