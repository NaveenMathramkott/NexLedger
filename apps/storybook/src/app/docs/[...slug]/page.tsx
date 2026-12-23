import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DocHeader } from '@/components/docs/doc-header';
import { getPageContent, STATIC_SLUGS } from '@/content/registry';

interface DocsPageProps {
  params: Promise<{ slug: string[] }>;
}

export function generateStaticParams(): Array<{ slug: string[] }> {
  return STATIC_SLUGS.map((slug) => ({ slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: DocsPageProps): Promise<Metadata> {
  const { slug } = await params;
  const entry = getPageContent(slug.join('/'));
  if (!entry) return { title: 'Page not found' };
  return {
    title: entry.page.title,
    description: entry.page.description,
    alternates: { canonical: `/docs/${entry.page.slug}` },
  };
}

export default async function DocsPage({ params }: DocsPageProps) {
  const { slug } = await params;
  const entry = getPageContent(slug.join('/'));
  if (!entry) notFound();
  const { page, Content } = entry;
  return (
    <>
      <DocHeader page={page} />
      <Content />
    </>
  );
}
