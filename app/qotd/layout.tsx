import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Biology question of the day · Mostafa Khalifa',
  description: 'One exam-style biology question every day, with the explanation and why each wrong answer is wrong.',
  openGraph: { title: 'Today’s biology question is up', description: 'One exam-style MCQ a day. Can you get it?', type: 'website', url: '/qotd' },
};
export default function QotdLayout({ children }: { children: React.ReactNode }) { return children; }
