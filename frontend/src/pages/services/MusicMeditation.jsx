import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Brain,
  Users,
  Building2,
  TrendingUp,
  Target,
  Heart,
  Music,
  Music2,
  Wind,
  Ear,
  PenLine,
  Eye,
  Waves,
  Sparkles,
  Shield,
  Zap,
  Calendar,
  Clock,
  Layers,
  Video,
  Sliders,
  Award,
  Gift,
  CalendarCheck,
  Info,
} from 'lucide-react';
import ServiceHero from '../../components/services/ServiceHero';
import ServiceCTA from '../../components/services/ServiceCTA';
import { sessionBookingsService, corporateBookingsService } from '../../services/supabase';
import { useFormProtection } from '../../components/FormProtection';

/* --------------------------- CONTENT --------------------------- */

const WHY_ITEMS = [
  { icon: Brain, label: 'Better Focus' },
  { icon: Heart, label: 'Reduced Stress' },
  { icon: TrendingUp, label: 'Stronger Memory' },
  { icon: Target, label: 'Improved Performance' },
  { icon: Sparkles, label: 'Emotional Regulation' },
  { icon: Music, label: 'Music-Based Meditation' },
];

const INDIVIDUAL_ELEMENTS = [
  { icon: Wind, label: 'Bhramari', body: 'Calms the mind' },
  { icon: Sparkles, label: 'Om Chanting', body: 'Grounds your thoughts' },
  { icon: Waves, label: 'Sound & Vibration', body: 'Awakens the senses' },
  { icon: Ear, label: 'Active Listening', body: 'Improves focus' },
  { icon: Eye, label: 'Visualizations & Affirmations', body: 'Supports positive thinking' },
  { icon: Wind, label: 'Guided Breathing', body: 'Regulates the body' },
  { icon: Music, label: 'Guided Music Meditation', body: 'Promotes relaxation' },
  { icon: Music2, label: 'Raags & Healing Sounds', body: 'Heals from within' },
];

const INDIVIDUAL_STRUCTURE = [
  { icon: Calendar, label: 'Duration', value: '3 Months' },
  { icon: Clock, label: 'Frequency', value: 'Weekly' },
  { icon: Clock, label: 'Session Length', value: '30-40 mins' },
  { icon: Layers, label: 'Flexible Plans', value: '4 / 8 / 12 Sessions' },
];

const INDIVIDUAL_OUTCOMES = [
  'Support emotional wellbeing',
  'Improve focus and productivity',
  'Re-orient and regulate your mental state',
  'Learn calming music meditation techniques',
  'Build everyday wellness habits',
  'Reconnect with yourself',
];

const INDIVIDUAL_PLANS = [
  { id: 'weekly-reset', name: 'Weekly Reset', sessions: '4 Sessions / Month', price: '' },
  { id: 'music-reset', name: 'Music Reset', sessions: '8 Sessions / Month', price: '' },
  { id: 'deep-practice', name: 'Deep Practice', sessions: '12 Sessions / Month', price: '' },
];

const CORPORATE_WHY = [
  { icon: Brain, label: 'Reduce Cognitive Fatigue' },
  { icon: Heart, label: 'Improve Employee Wellbeing' },
  { icon: Target, label: 'Increase Focus and Productivity' },
  { icon: Shield, label: 'Prevent Burnout' },
  { icon: Users, label: 'Build Team Cohesion' },
  { icon: Zap, label: 'Support ESG and Wellbeing Goals' },
];

const CORPORATE_JOURNEY = [
  { n: '1', title: 'RESET', body: ' Release the stress your mind carries through the day.' },
  { n: '2', title: 'REGULATE', body: ' Use music and breathwork to regulate focus and attention.' },
  { n: '3', title: 'RESTORE', body: 'Take guided practices beyond the session and into everyday life.' },
];

const CORPORATE_OUTCOMES = [
  'Sharpen focus and stay present in meetings',
  'Release stress before it turns into burnout',
  'Handle pressure with more patience and less friction',
  'Return to work feeling lighter, not drained',
  'Reduce sick days lost to exhaustion and overwhelm',
  'Build a workplace where people feel cared for, and where it shows in their work',
];

const CORPORATE_DELIVERY = [
  { icon: Video, label: 'Virtual only (Zoom / Google Meet)' },
  { icon: Users, label: 'Flexible group size' },
  { icon: Sliders, label: 'Customised session format' },
  { icon: Sparkles, label: 'Bespoke programs designed specifically for each organisation' },
  { icon: Award, label: 'Expert facilitators' },
  { icon: Gift, label: 'Take-home resources' },
];

const FAQS = [
  {
    q: 'Who can join these sessions?',
    a: (
      <>
        Anyone looking to reduce stress, improve focus, or explore music as a
        wellness tool. No prior{' '}
        <Link to="/services/online-music-classes" className="font-medium text-orange underline underline-offset-4 transition-colors hover:text-orange-dark">
          music training
        </Link>{' '}
        is required.
      </>
    ),
  },
  { q: 'Do I need prior music experience?', a: 'Not at all. Everything is guided, and the sessions are designed for absolute beginners as well as experienced musicians.' },
  {
    q: 'Can sessions be conducted online?',
    a: (
      <>
        Yes, all sessions run online via Zoom or Google Meet. In-person
        sessions are available{' '}
        <Link to="/contact" className="font-medium text-orange underline underline-offset-4 transition-colors hover:text-orange-dark">
          on request
        </Link>
        .
      </>
    ),
  },
  { q: 'Are corporate sessions customised?', a: 'Yes, every corporate program is tailored to the specific goals and culture of your organisation.' },
  { q: 'How do bookings work?', a: 'Pick a plan or send a corporate enquiry from the form below. Our team will reach out on WhatsApp to confirm your slot.' },
  { q: 'Are the meditation sessions one-on-one or in groups?', a: 'We have both options. You can choose one-on-one sessions for a more personal approach, or group sessions if you prefer meditating together with others.' },
];

/* --------------------------- HELPERS --------------------------- */

const scrollTo = (ref) => {
  if (ref?.current) {
    ref.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

/* --------------------------- COMPONENT --------------------------- */

export default function MusicMeditation() {
  const [tab, setTab] = useState('individual'); // 'individual' | 'corporate'
  const bookingRef = useRef(null);

  const [kind, setKind] = useState('individual');
  const [openFaq, setOpenFaq] = useState(0);

  const [ind, setInd] = useState({ name: '', email: '', phone: '', plan: '', goals: '' });
  const [corp, setCorp] = useState({ name: '', workEmail: '', company: '', team: '', goals: '' });
  const [loading, setLoading] = useState(false);
  const [ok, setOk] = useState(false);
  const individualProtection = useFormProtection();
  const corporateProtection = useFormProtection();

  const openBooking = (which, plan) => {
    setKind(which);
    if (which === 'individual' && plan) setInd((f) => ({ ...f, plan }));
    setOk(false);
    setTimeout(() => scrollTo(bookingRef), 30);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (loading) return;

    const formProtection = kind === 'individual' ? individualProtection : corporateProtection;
    if (kind === 'individual' && (!ind.name || !ind.email || !ind.phone || !ind.plan)) {
      toast.error('Please fill in all required fields.');
      return;
    }
    if (kind === 'corporate' && (!corp.name || !corp.workEmail || !corp.company)) {
      toast.error('Please fill in all required fields.');
      return;
    }

    setLoading(true);
    try {
      if (kind === 'individual') {
        const planName = INDIVIDUAL_PLANS.find((p) => p.id === ind.plan)?.name || 'Not selected';
        await sessionBookingsService.createMMIndividual({
          name: ind.name,
          email: ind.email,
          phone: ind.phone,
          plan: ind.plan,
          goals: ind.goals,
          notes: `Plan label: ${planName}`,
          captchaToken: individualProtection.captchaToken,
          honeypot: individualProtection.honeypot,
        });
        setInd({ name: '', email: '', phone: '', plan: '', goals: '' });
      } else {
        await corporateBookingsService.create({
          contactName: corp.name,
          workEmail: corp.workEmail,
          companyName: corp.company,
          teamSize: corp.team,
          goals: corp.goals,
          captchaToken: corporateProtection.captchaToken,
          honeypot: corporateProtection.honeypot,
        });
        setCorp({ name: '', workEmail: '', company: '', team: '', goals: '' });
      }
      setOk(true);
      toast.success(
        kind === 'individual'
          ? 'Your session request is in. We will WhatsApp you shortly.'
          : 'Proposal request received. Our team will get back within a day.',
      );
    } catch (err) {
      toast.error(err.message || 'Something went wrong. Please try again.');
    } finally {
      formProtection.reset();
      setLoading(false);
    }
  };

  return (
    <main data-testid="music-meditation-page" className="bg-white page-fade-in">
      <style>{`
        @keyframes udukku-rise { from { opacity:0; transform:translateY(14px);} to { opacity:1; transform:translateY(0);} }
        @keyframes udukku-drift { 0% { transform: translateY(0px) rotate(-2deg); } 50% { transform: translateY(-14px) rotate(-2deg); } 100% { transform: translateY(0px) rotate(-2deg); } }
        .tab-panel { animation: udukku-fade 0.45s ease both; }
        @keyframes udukku-fade { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>

      <ServiceHero
        testId="music-meditation-hero"
        eyebrow="Music & Meditation"
        headline={
          <>
            Experience the{' '}
            <span className="text-italic-serif text-orange">healing power</span>{' '}
            of music.
          </>
        }
        description="Guided music wellness experiences that use music for stress relief, improved focus, overall wellbeing and help you tap into the transformative power of music."
        pills={[
          { icon: Ear, label: 'Listen' },
          { icon: Brain, label: 'Focus' },
          { icon: Users, label: 'Connect' },
          { icon: PenLine, label: 'Reflect' },

        ].map(({ icon: Icon, label }) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            {Icon && <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />}
            {label}
          </span>
        ))}
        imageSrc="/assets/images/events/community-listening-circle.jpg"
        imageAlt="A guided music meditation session in a warm room"
        //chipTitle="Music As Medicine"
        //chipSubtitle="A daily wellness practice"
      />

      {/* Why music wellness — dark editorial band */}
      <section className="bg-brown-dark">
        <div className="udukku-section py-16 md:py-20">
          <h2 className="text-italic-serif text-orange text-3xl md:text-4xl mb-6">
            Why music wellness
          </h2>
          <p className="max-w-2xl text-white/75 text-base md:text-lg leading-relaxed mb-10">
            Neuroscience shows that music engages the brain’s systems for emotion, 
            attention, memory, and relaxation. Studies indicate that music-based
            experiences such as sound healing sessions, can help reduce stress, ease anxiety, improve focus, and support
            emotional wellbeing.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 md:gap-4">
            {WHY_ITEMS.map((w) => {
              const Icon = w.icon;
              return (
                <article
                  key={w.label}
                  className="rounded-2xl bg-cream border border-brown-dark/10 p-5 flex flex-col items-center text-center min-h-[130px] justify-center"
                >
                  <span className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-white border border-brown-dark/10 text-orange">
                    <Icon className="w-[18px] h-[18px]" strokeWidth={1.8} />
                  </span>
                  <div className="mt-3 text-brown-dark text-sm font-medium leading-snug">
                    {w.label}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Choose journey — segmented toggle (single selector) */}
      <section className="bg-cream">
        <div className="udukku-section py-16 md:py-20">
          <h2 className="text-display text-brown-dark text-3xl md:text-4xl mb-6">
            Choose your wellness journey
          </h2>

          <div
            role="tablist"
            aria-label="Wellness journey"
            data-testid="journey-toggle"
            className="relative flex flex-col sm:inline-flex sm:flex-row w-full sm:w-auto rounded-3xl sm:rounded-full p-1.5 gap-1.5 sm:gap-0 bg-white border border-brown-dark/10 shadow-[0_10px_30px_-20px_rgba(102,54,20,0.35)]"
          >
            <ToggleOption
              active={tab === 'individual'}
              icon={Users}
              label="Individual & Group Wellness"
              onClick={() => setTab('individual')}
              testid="toggle-individual"
            />
            <ToggleOption
              active={tab === 'corporate'}
              icon={Building2}
              label="Corporate Wellness Programs"
              onClick={() => setTab('corporate')}
              testid="toggle-corporate"
            />
          </div>
          <p className="mt-3 text-brown-mid/75 text-sm">
            Select a wellness journey to explore its programs.
          </p>
        </div>
      </section>

      {/* Interactive explorer — dark editorial band */}
      <section className="bg-brown-dark">
        <div className="udukku-section py-16 md:py-20">
          {tab === 'individual' ? (
            <IndividualPanel
              key="individual"
              onBook={(planId) => openBooking('individual', planId)}
            />
          ) : (
            <CorporatePanel
              key="corporate"
              onRequest={() => openBooking('corporate')}
            />
          )}
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-cream">
        <div className="udukku-section py-16 md:py-20">
          <h2 className="text-display text-brown-dark text-3xl md:text-4xl mb-8">
            Frequently asked
          </h2>
          {/* items-start: stops a closed FAQ from stretching to match the
              height of the open one beside it in the same grid row */}
          <div className="grid grid-cols-1 md:grid-cols-2 items-start gap-3 md:gap-4">
            {FAQS.map((f, i) => (
              <FaqRow
                key={f.q}
                open={openFaq === i}
                onToggle={() => setOpenFaq(openFaq === i ? -1 : i)}
                q={f.q}
                a={f.a}
                testid={`faq-${i}`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Booking form — dark editorial band, form wrapped in cream card */}
      <section ref={bookingRef} className="bg-brown-dark">
        <div className="udukku-section py-16 md:py-20">
          <div className="rounded-[28px] md:rounded-[36px] bg-cream border border-brown-dark/10 p-8 md:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 md:gap-12">
            <div className="lg:col-span-4">
              <span className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-white border border-brown-dark/10 text-orange">
                <CalendarCheck className="w-5 h-5" strokeWidth={1.8} />
              </span>
              <h3 className="text-display text-brown-dark text-3xl md:text-4xl mt-5">
                Book your session
              </h3>
              <p className="mt-3 text-brown-mid text-sm md:text-base leading-relaxed">
                Tell us about yourself and we will recommend the right
                wellness experience.
              </p>
            </div>

            <div className="lg:col-span-8">
              <div className="text-[11px] uppercase tracking-[0.22em] text-brown-mid mb-3">
                I am interested in
              </div>
              <div
                data-testid="booking-kind-group"
                className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6"
              >
                <KindOption
                  testid="booking-kind-individual"
                  selected={kind === 'individual'}
                  label="Individual & Group Wellness"
                  onClick={() => {
                    setKind('individual');
                    setOk(false);
                    individualProtection.reset();
                    corporateProtection.reset();
                  }}
                />
                <KindOption
                  testid="booking-kind-corporate"
                  selected={kind === 'corporate'}
                  label="Corporate Wellness"
                  onClick={() => {
                    setKind('corporate');
                    setOk(false);
                    individualProtection.reset();
                    corporateProtection.reset();
                  }}
                />
              </div>

              {ok ? (
                <div
                  data-testid="booking-success"
                  className="rounded-2xl bg-white border border-orange/40 p-6"
                >
                  <div className="flex items-center gap-3 text-orange">
                    <CheckCircle2 className="w-6 h-6" />
                    <span className="text-display text-2xl text-brown-dark">
                      {kind === 'individual' ? "You're in." : 'Request received.'}
                    </span>
                  </div>
                  <p className="mt-2 text-brown-mid text-sm md:text-base">
                    {kind === 'individual'
                      ? 'A wellness curator will WhatsApp you shortly to confirm your slot.'
                      : 'Our corporate team will send a tailored proposal within a day.'}
                  </p>
                </div>
              ) : kind === 'individual' ? (
                <IndividualForm
                  form={ind}
                  setForm={setInd}
                  loading={loading}
                  onSubmit={submit}
                  securityFields={individualProtection.fields}
                />
              ) : (
                <CorporateForm
                  form={corp}
                  setForm={setCorp}
                  loading={loading}
                  onSubmit={submit}
                  securityFields={corporateProtection.fields}
                />
              )}
            </div>
          </div>
        </div>
      </section>

      <ServiceCTA
        eyebrow="Begin your practice"
        headline={<>Let music guide your <span className="text-italic-serif text-orange">wellbeing</span>.</>}
        description="Whether you are seeking personal wellbeing or a healthier workplace, we will help you begin."
        //ctaLabel="Book Now"
        //ctaTo="/booking"
        testId="mm-book-cta"
      />
    </main>
  );
}

/* --------------------------- SUBCOMPONENTS --------------------------- */

const ToggleOption = ({ active, icon: Icon, label, onClick, testid }) => (
  <button
    type="button"
    role="tab"
    aria-selected={active}
    onClick={onClick}
    data-testid={testid}
    className={`inline-flex w-full sm:w-auto items-center justify-center gap-2 h-11 px-5 rounded-full text-sm md:text-[15px] font-medium transition-all duration-300 whitespace-nowrap ${
      active
        ? 'bg-orange text-white shadow-[0_8px_20px_-8px_rgba(200,75,26,0.5)]'
        : 'text-brown-mid hover:text-brown-dark'
    }`}
  >
    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.8} />
    <span className="truncate">{label}</span>
  </button>
);

const IndividualPanel = ({ onBook }) => (
  <div className="tab-panel rounded-2xl bg-cream border border-brown-dark/10 p-6 md:p-10">
    <div className="max-w-3xl mb-8">
      <div className="uppercase tracking-[0.28em] text-xs text-orange mb-3">
        Individual & Group Wellness
      </div>
      <h3 className="text-display text-brown-dark text-2xl md:text-3xl">
        Find balance through <span className="text-italic-serif text-orange">music</span>
      </h3>
      <p className="mt-4 text-brown-mid text-sm md:text-base leading-relaxed">
        We’re constantly processing information, making decisions and switching between tasks. Unlike our ancestors, our days demand far more from our minds than our bodies.
        And that’s where our online music meditation sessions come in.
      </p>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 max-w-3xl mb-10">
      {INDIVIDUAL_ELEMENTS.map((e) => {
        const Icon = e.icon;
        return (
          <div key={e.label} className="flex items-start gap-3 text-brown-dark text-sm">
            <Icon className="w-4 h-4 text-orange mt-[2px] shrink-0" strokeWidth={1.8} />
            <span>
              {e.label}
              <span className="text-brown-mid"> — {e.body}</span>
            </span>
          </div>
        );
      })}
    </div>

    <div className="uppercase tracking-[0.28em] text-xs text-orange mb-5">
      Program structure
    </div>
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-10">
      {INDIVIDUAL_STRUCTURE.map((s) => {
        const Icon = s.icon;
        return (
          <div key={s.label} className="rounded-2xl bg-white border border-brown-dark/10 p-4 text-center">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-cream text-orange mb-2">
              <Icon className="w-[16px] h-[16px]" strokeWidth={1.8} />
            </span>
            <div className="text-brown-dark text-sm font-medium">{s.label}</div>
            <div className="text-brown-mid text-xs mt-0.5">{s.value}</div>
          </div>
        );
      })}
    </div>

    <div className="uppercase tracking-[0.28em] text-xs text-orange mb-5">
      What you will gain
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 max-w-3xl mb-10">
      {INDIVIDUAL_OUTCOMES.map((o) => (
        <div key={o} className="flex items-start gap-2.5 text-brown-dark text-sm">
          <CheckCircle2 className="w-4 h-4 text-orange mt-[2px] shrink-0" strokeWidth={2} />
          <span>{o}</span>
        </div>
      ))}
    </div>

    <div className="uppercase tracking-[0.28em] text-xs text-orange mb-5">
      Choose your plan
    </div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4 mb-4">
      {INDIVIDUAL_PLANS.map((p) => (
        <div
          key={p.id}
          data-testid={`plan-${p.id}`}
          className="rounded-2xl bg-white border border-brown-dark/10 p-5 text-center"
        >
          <div className="text-orange text-base font-semibold">{p.name}</div>
          <div className="mt-1 text-brown-mid text-xs">{p.sessions}</div>
          <div className="mt-3 text-display text-brown-dark text-3xl">{p.price}</div>
          <button
            type="button"
            onClick={() => onBook(p.id)}
            data-testid={`plan-${p.id}-choose`}
            className="mt-4 inline-flex items-center h-10 px-5 rounded-full bg-orange text-white text-sm font-medium hover:bg-orange-dark transition-colors"
          >
            Choose Plan
          </button>
        </div>
      ))}
    </div>
    <p className="text-brown-mid/70 text-xs mb-8 text-center md:text-left">
      International pricing available upon request.
    </p>

    <div className="text-center md:text-left">
      <button
        type="button"
        onClick={() => onBook()}
        data-testid="individual-book-cta"
        className="inline-flex items-center h-12 px-8 rounded-full bg-orange text-white text-[15px] font-medium hover:bg-orange-dark transition-colors"
      >
        Book My Wellness Session
      </button>
    </div>
  </div>
);

const CorporatePanel = ({ onRequest }) => (
  <div className="tab-panel rounded-2xl bg-cream border border-brown-dark/10 p-6 md:p-10">
    <div className="max-w-3xl mb-8">
      <div className="uppercase tracking-[0.28em] text-xs text-orange mb-3">
        Corporate Wellness
      </div>
      <h3 className="text-display text-brown-dark text-2xl md:text-3xl">
        Music as a performance tool for your <span className="text-italic-serif text-orange">workforce</span>
      </h3>
      <p className="mt-4 text-brown-mid text-sm md:text-base leading-relaxed">
        A structured, evidence-informed wellness program designed to build
        measurable cognitive and emotional regulation skills.
      </p>
    </div>

    <div className="uppercase tracking-[0.28em] text-xs text-orange mb-5">
      Why organisations choose this
    </div>
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 md:gap-4 mb-10">
      {CORPORATE_WHY.map((w) => {
        const Icon = w.icon;
        return (
          <div key={w.label} className="rounded-2xl bg-white border border-brown-dark/10 p-4 text-center min-h-[120px] flex flex-col items-center justify-center">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-cream text-orange mb-2">
              <Icon className="w-[16px] h-[16px]" strokeWidth={1.8} />
            </span>
            <div className="text-brown-dark text-xs md:text-[13px] font-medium leading-snug">
              {w.label}
            </div>
          </div>
        );
      })}
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-10 mb-10">
      <div>
        <div className="uppercase tracking-[0.28em] text-xs text-orange mb-4">
          Program journey
        </div>
        <div className="space-y-4">
          {CORPORATE_JOURNEY.map((s) => (
            <div key={s.n} className="flex items-start gap-4">
              <span className="shrink-0 w-9 h-9 rounded-full bg-orange text-white text-sm font-semibold inline-flex items-center justify-center">
                {s.n}
              </span>
              <div>
                <div className="text-brown-dark text-base font-semibold tracking-wide">
                  {s.title}
                </div>
                <div className="text-brown-mid text-sm mt-0.5 leading-relaxed">
                  {s.body}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="uppercase tracking-[0.28em] text-xs text-orange mb-4">
          Employee outcomes
        </div>
        <div className="grid grid-cols-1 gap-2.5">
          {CORPORATE_OUTCOMES.map((o) => (
            <div key={o} className="flex items-start gap-2.5 text-brown-dark text-sm">
              <CheckCircle2 className="w-4 h-4 text-orange mt-[2px] shrink-0" strokeWidth={2} />
              <span>{o}</span>
            </div>
          ))}
        </div>
      </div>
    </div>

    <div className="uppercase tracking-[0.28em] text-xs text-orange mb-5">
      Delivery format
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4 mb-10">
      {CORPORATE_DELIVERY.map((d) => {
        const Icon = d.icon;
        return (
          <div
            key={d.label}
            className="rounded-2xl bg-white border border-brown-dark/10 p-4 flex items-center gap-3"
          >
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-cream text-orange">
              <Icon className="w-[16px] h-[16px]" strokeWidth={1.8} />
            </span>
            <div className="text-brown-dark text-sm">{d.label}</div>
          </div>
        );
      })}
    </div>

    <div>
      <button
        type="button"
        onClick={onRequest}
        data-testid="corporate-request-cta"
        className="inline-flex items-center h-12 px-8 rounded-full bg-orange text-white text-[15px] font-medium hover:bg-orange-dark transition-colors"
      >
        Request Corporate Proposal
      </button>
    </div>
  </div>
);

const FaqRow = ({ q, a, open, onToggle, testid }) => (
  <div
    data-testid={testid}
    className={`self-start rounded-2xl border transition-colors ${
      open ? 'bg-white border-orange/40' : 'bg-white border-brown-dark/10'
    }`}
  >
    <button
      type="button"
      onClick={onToggle}
      className="w-full flex items-center justify-between gap-4 p-5 text-left"
      aria-expanded={open}
    >
      <span className="text-brown-dark text-sm md:text-base font-medium">
        {q}
      </span>
      <ChevronDown
        className={`w-4 h-4 shrink-0 text-brown-mid transition-transform ${
          open ? 'rotate-180' : ''
        }`}
        strokeWidth={2}
      />
    </button>
    {open && (
      <div className="px-5 pb-5 -mt-1 text-brown-mid text-sm leading-relaxed">
        {a}
      </div>
    )}
  </div>
);

const KindOption = ({ selected, label, onClick, testid }) => (
  <button
    type="button"
    onClick={onClick}
    data-testid={testid}
    className={`text-left rounded-2xl px-5 py-4 border transition-all ${
      selected
        ? 'bg-white border-orange text-brown-dark'
        : 'bg-white border-brown-dark/10 text-brown-mid hover:border-orange/40'
    }`}
    aria-pressed={selected}
  >
    <div className="flex items-center gap-3">
      <span
        className={`w-4 h-4 rounded-full border flex items-center justify-center ${
          selected ? 'border-orange' : 'border-brown-dark/30'
        }`}
      >
        {selected && <span className="w-2 h-2 rounded-full bg-orange" />}
      </span>
      <span className="text-sm md:text-[15px] font-medium">{label}</span>
    </div>
  </button>
);

/* ----- Individual form (light) ----- */
const IndividualForm = ({ form, setForm, loading, onSubmit, securityFields }) => {
  const on = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  return (
    <form
      onSubmit={onSubmit}
      data-testid="individual-form"
      className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5"
    >
      <LightField label="Full Name *" name="name" value={form.name} onChange={on} testid="ind-field-name" required />
      <LightField label="Email *" type="email" name="email" value={form.email} onChange={on} testid="ind-field-email" required />
      <LightField wide label="WhatsApp Number *" type="tel" name="phone" value={form.phone} onChange={on} placeholder="+91 98xxxxxxxx" testid="ind-field-phone" required />
      <label className="md:col-span-2 block">
        <span className="block text-[11px] uppercase tracking-[0.22em] text-brown-mid mb-2">Preferred Plan *</span>
        <select
          name="plan"
          value={form.plan}
          onChange={on}
          required
          data-testid="ind-field-plan"
          className="w-full h-12 rounded-2xl bg-white border border-brown-dark/15 px-4 text-brown-dark focus:outline-none focus:border-orange focus:ring-2 focus:ring-orange/20 transition text-sm"
        >
          <option value="" disabled>Select a plan</option>
          {INDIVIDUAL_PLANS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {p.price} · {p.sessions}
            </option>
          ))}
        </select>
      </label>
      <LightTextarea label="Your Wellness Goals" name="goals" value={form.goals} onChange={on} rows={3} placeholder="e.g. reduce stress, improve focus, sleep better" testid="ind-field-goals" />
      <WhatHappensNext />
      {securityFields}
      <div className="md:col-span-2 mt-1 text-center md:text-left">
        <button
          type="submit"
          disabled={loading}
          data-testid="ind-submit"
          className="inline-flex items-center gap-2 h-12 px-8 rounded-full bg-orange text-white text-[15px] font-medium hover:bg-orange-dark transition-colors disabled:opacity-60"
        >
          {loading ? 'Booking…' : 'Book My Session'}
          <ArrowUpRight className="w-4 h-4" />
        </button>
      </div>
    </form>
  );
};

const CorporateForm = ({ form, setForm, loading, onSubmit, securityFields }) => {
  const on = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  return (
    <form
      onSubmit={onSubmit}
      data-testid="corporate-form"
      className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5"
    >
      <LightField label="Contact Name *" name="name" value={form.name} onChange={on} testid="corp-field-name" required />
      <LightField label="Work Email *" type="email" name="workEmail" value={form.workEmail} onChange={on} testid="corp-field-email" required />
      <LightField label="Company Name *" name="company" value={form.company} onChange={on} testid="corp-field-company" required />
      <LightField label="Team Size" name="team" value={form.team} onChange={on} placeholder="e.g. 25 to 50" testid="corp-field-team" />
      <LightTextarea label="Goals for Your Team" name="goals" value={form.goals} onChange={on} rows={3} placeholder="e.g. reduce burnout, improve focus, build cohesion" testid="corp-field-goals" />
      <WhatHappensNext />
      {securityFields}
      <div className="md:col-span-2 mt-1">
        <button
          type="submit"
          disabled={loading}
          data-testid="corp-submit"
          className="inline-flex items-center gap-2 h-12 px-8 rounded-full bg-orange text-white text-[15px] font-medium hover:bg-orange-dark transition-colors disabled:opacity-60"
        >
          {loading ? 'Sending…' : 'Request Corporate Proposal'}
          <ArrowUpRight className="w-4 h-4" />
        </button>
      </div>
    </form>
  );
};

/* ----- Reassuring "What happens next?" block ----- */
const WhatHappensNext = () => (
  <div
    data-testid="what-happens-next"
    className="md:col-span-2 rounded-2xl bg-white border border-brown-dark/10 p-5 md:p-6"
  >
    <div className="flex items-center gap-2.5 mb-3">
      <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-orange/10 text-orange">
        <Info className="w-4 h-4" strokeWidth={2} />
      </span>
      <h4 className="text-brown-dark text-sm md:text-base font-semibold tracking-tight">
        What happens next?
      </h4>
    </div>
    <ul className="space-y-1.5 pl-1">
      <li className="flex items-start gap-2 text-brown-mid text-xs md:text-sm leading-relaxed">
        <span className="mt-[6px] inline-block w-1.5 h-1.5 rounded-full bg-orange shrink-0" />
        <span>Submit your request using the form.</span>
      </li>
      <li className="flex items-start gap-2 text-brown-mid text-xs md:text-sm leading-relaxed">
        <span className="mt-[6px] inline-block w-1.5 h-1.5 rounded-full bg-orange shrink-0" />
        <span>Our team will review your requirements.</span>
      </li>
      <li className="flex items-start gap-2 text-brown-mid text-xs md:text-sm leading-relaxed">
        <span className="mt-[6px] inline-block w-1.5 h-1.5 rounded-full bg-orange shrink-0" />
        <span>
          We&apos;ll contact you within{' '}
          <span className="text-orange font-medium">24 hours</span> to discuss
          the right program, availability, pricing and the next steps.
        </span>
      </li>
      <li className="flex items-start gap-2 text-brown-mid text-xs md:text-sm leading-relaxed">
        <span className="mt-[6px] inline-block w-1.5 h-1.5 rounded-full bg-orange shrink-0" />
        <span>
          <span className="text-orange font-medium">No payment</span> is
          required at this stage.
        </span>
      </li>
    </ul>
  </div>
);

/* ----- Light form fields ----- */
const LightField = ({ label, wide, testid, ...props }) => (
  <label className={`block ${wide ? 'md:col-span-2' : ''}`}>
    <span className="block text-[11px] uppercase tracking-[0.22em] text-brown-mid mb-2">{label}</span>
    <input
      {...props}
      data-testid={testid}
      className="w-full h-12 rounded-2xl bg-white border border-brown-dark/15 px-4 text-brown-dark placeholder:text-brown-mid/60 focus:outline-none focus:border-orange focus:ring-2 focus:ring-orange/20 transition text-sm"
    />
  </label>
);

const LightTextarea = ({ label, testid, ...props }) => (
  <label className="md:col-span-2 block">
    <span className="block text-[11px] uppercase tracking-[0.22em] text-brown-mid mb-2">{label}</span>
    <textarea
      {...props}
      data-testid={testid}
      className="w-full rounded-2xl bg-white border border-brown-dark/15 px-4 py-3 text-brown-dark placeholder:text-brown-mid/60 focus:outline-none focus:border-orange focus:ring-2 focus:ring-orange/20 transition resize-none text-sm"
    />
  </label>
);