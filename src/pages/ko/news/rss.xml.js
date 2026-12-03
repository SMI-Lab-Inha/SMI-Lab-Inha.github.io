import rss from '@astrojs/rss';
import { news } from '../../../data/content';
import { newsBody, newsSlug } from '../../../lib/content';
import site from '../../../data/site.json';

// The Korean edition's own feed, with each item's Korean title and text.
export function GET(context) {
  return rss({
    title: `${site.name} 소식`,
    description: `${site.ko.university} ${site.ko.fullName}의 연구, 논문, 구성원, 학생 모집 소식.`,
    site: context.site,
    items: news
      .filter((item) => item.date)
      .map((item) => ({
        title: item.ko.title,
        description: newsBody(item, 'ko'),
        pubDate: new Date(`${item.date}T00:00:00Z`),
        link: `/ko/news/${newsSlug(item)}/`,
      })),
    customData: '<language>ko</language>',
  });
}
