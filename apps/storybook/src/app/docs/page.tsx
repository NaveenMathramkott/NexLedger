import type { Metadata } from 'next';
import { DocHeader } from '@/components/docs/doc-header';
import { getPageContent } from '@/content/registry';

const entry = getPageContent('');

export const metadata: Metadata = {
  title: entry?.page.title,
  description: entry?.page.description,
  alternates: { canonical: '/docs' },
};

export default function DocsIntroductionPage() {
  if (!entry) return null;
  const { page, Content } = entry;
  return (
    <>
      <DocHeader page={page} />
      <Content />
    </>
  );
}
