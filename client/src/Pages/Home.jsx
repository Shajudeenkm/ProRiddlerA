// Home.jsx — Real homepage assembling hero + categories + about sections.

import HeroSection    from '@/Components/HeroSection/HeroSection';
import CategoryGrid   from '@/Components/CategoryGrid/CategoryGrid';
import AboutSection   from '@/Components/AboutSection/AboutSection';

export default function Home() {
  return (
    <>
      <HeroSection />
      <CategoryGrid />
      <AboutSection />
    </>
  );
}