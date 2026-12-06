import { useState } from 'react';
import { SiteChrome } from '#/components/layout/site-chrome.tsx';
import { OfficeSpotlight, OfficeStage } from '#/components/office/index.ts';
import { businesses, stepBusinessIndex } from '#/lib/businesses.ts';
import { pageMeta } from '#/lib/meta.ts';
import { pageByPath } from '#/lib/pages.ts';
import { text } from './text.ts';

const page = pageByPath('/office');

export const meta = () =>
  pageMeta({
    title: page?.title ?? text.officeTitle,
    description: page?.description ?? text.officeSummary,
    path: '/office',
  });

export default function Office() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [overview, setOverview] = useState(true);

  const handleSelect = (index: number) => {
    setSelectedIndex(index);
    setOverview(false);
  };

  const handleStep = (delta: number) => {
    setSelectedIndex((prev) => stepBusinessIndex(prev, delta));
    setOverview(false);
  };

  return (
    <SiteChrome currentPath="/office">
      <div className="office-header">
        <h1>{text.officeTitle}</h1>
        <p>{text.officeSummary}</p>
      </div>
      <OfficeStage
        businesses={businesses}
        selectedIndex={selectedIndex}
        overview={overview}
        onSelect={handleSelect}
        onResetOverview={() => setOverview(true)}
        fallbackSrc="/images/office-fallback.webp"
      />
      <OfficeSpotlight
        businesses={businesses}
        selectedIndex={selectedIndex}
        onStep={handleStep}
        onSelect={handleSelect}
      />
    </SiteChrome>
  );
}
