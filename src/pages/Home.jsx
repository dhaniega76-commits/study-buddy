import Hero from '../components/home/Hero.jsx'
import FeaturedBuddies from '../components/home/FeaturedBuddies.jsx'
import PopularSubjects from '../components/home/PopularSubjects.jsx'
import HowItWorks from '../components/home/HowItWorks.jsx'
import AdSection from '../components/home/AdSection.jsx'
import PromoSection from '../components/home/PromoSection.jsx'

// Urutan section = urutan di layar. Pindahkan baris untuk mengubah susunan.
export default function Home() {
  return (
    <main>
      <Hero />
      <PromoSection />
      <PopularSubjects />
      <FeaturedBuddies />
      <HowItWorks />
      <AdSection />
    </main>
  )
}
