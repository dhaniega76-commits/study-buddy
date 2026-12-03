import Hero from '../components/home/Hero.jsx'
import FeaturedBuddies from '../components/home/FeaturedBuddies.jsx'
import PopularSubjects from '../components/home/PopularSubjects.jsx'
import HowItWorks from '../components/home/HowItWorks.jsx'
import AdSection from '../components/home/AdSection.jsx'

// Urutan section = urutan di layar. Pindahkan baris untuk mengubah susunan.
export default function Home() {
  return (
    <main>
      <Hero />
      <PopularSubjects />
      <FeaturedBuddies />
      <HowItWorks />
      <AdSection />
    </main>
  )
}
