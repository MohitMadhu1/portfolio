import { getGitHubHeatmap } from '@/content/githubHeatmap';
import { Experience } from '@/experience/Experience';

export const revalidate = 86400;

export default async function HomePage() {
  const heatmap = await getGitHubHeatmap();
  return <Experience heatmap={heatmap} />;
}
