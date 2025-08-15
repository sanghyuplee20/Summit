import React, { useState, useEffect, useRef, lazy, Suspense } from "react";
import { Session } from "@supabase/supabase-js";
import { useNavigate } from "react-router-dom";
import supabase from "../lib/supabaseClient";
import Navbar from "../components/Navbar";
import AgreementDialog from "../components/AgreementDialog";
import { Parallax, ParallaxLayer } from "@react-spring/parallax";
import { useIsMobile } from "@/hooks/useIsMobile";

const LogoCarousel = lazy(() => import("@/components/LogoCarousel"));

import bg1 from "/bg1.png";
import bg2 from "/bg2.png";
import bg3 from "/bg3.png";
import bg4 from "/bg4.png";

import dashboardVideo from "/dashboard.mp4";
import chatbotVideo from "/chatbot.mp4";

const LoadingSpinner = () => (
  <div className="flex items-center justify-center w-full h-full min-h-[200px]">
    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-white"></div>
  </div>
);

const OptimizedVideo: React.FC<{
  src: string;
  className?: string;
  maxHeight?: string;
  aspectRatio?: string;
  objectFit?: React.CSSProperties["objectFit"];
}> = ({
  src,
  className = "w-full h-auto",
  maxHeight = "none",
  aspectRatio = "auto",
  objectFit = "contain",
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 },
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      if (containerRef.current) {
        observer.disconnect();
      }
    };
  }, []);

  useEffect(() => {
    const handleLoadedData = () => {
      setIsLoaded(true);
    };

    if (videoRef.current) {
      videoRef.current.addEventListener("loadeddata", handleLoadedData);
    }

    return () => {
      if (videoRef.current) {
        videoRef.current.removeEventListener("loadeddata", handleLoadedData);
      }
    };
  }, [isVisible]);

  return (
    <div
      ref={containerRef}
      className="relative rounded-lg overflow-hidden shadow-2xl bg-black"
      style={{
        maxHeight,
        aspectRatio,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      {(!isVisible || !isLoaded) && <LoadingSpinner />}
      {isVisible && (
        <video
          ref={videoRef}
          autoPlay
          loop
          muted
          playsInline
          className={`${className} ${isLoaded ? "opacity-100" : "opacity-0"} transition-opacity duration-300`}
          style={{
            maxHeight,
            objectFit,
            width: "100%",
            height: "100%",
          }}
        >
          <source src={src} type="video/mp4" />
          Your browser does not support the video tag.
        </video>
      )}
    </div>
  );
};

const LazyBackgroundImage: React.FC<{
  src: string;
  className?: string;
  style?: React.CSSProperties;
}> = ({ src, className, style }) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const imgRef = useRef(null);

  useEffect(() => {
    const img = new Image();
    img.src = src;
    img.onload = () => {
      setIsLoaded(true);
    };
  }, [src]);

  return (
    <div
      ref={imgRef}
      className={`${className} ${isLoaded ? "opacity-100" : "opacity-0"} transition-opacity duration-500`}
      style={{
        ...style,
        backgroundImage: isLoaded ? `url(${src})` : "none",
        backgroundColor: !isLoaded ? "#151e19" : "transparent",
      }}
    ></div>
  );
};

const Home: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [openAgreement, setOpenAgreement] = useState(false);
  const [imagesPreloaded, setImagesPreloaded] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const navigate = useNavigate();
  const parallaxRef = useRef(null);
  const isMobile = useIsMobile();

  useEffect(() => {
    const imagesToPreload = [bg1, bg2, bg3, bg4];
    let loadedCount = 0;

    interface PreloadImage {
      (src: string): Promise<string>;
    }

    const preloadImage: PreloadImage = (src) => {
      return new Promise((resolve) => {
        const img = new Image();
        img.src = src;
        img.onload = () => {
          loadedCount++;
          setLoadProgress(
            Math.round((loadedCount / imagesToPreload.length) * 100),
          );
          resolve(src);
        };
        img.onerror = () => {
          loadedCount++;
          setLoadProgress(
            Math.round((loadedCount / imagesToPreload.length) * 100),
          );
          console.error(`Failed to load image: ${src}`);
          resolve(src);
        };
      });
    };

    Promise.all([preloadImage(bg1), preloadImage(bg2)])
      .then(() => {
        setImagesPreloaded(true);
        imagesToPreload.slice(2).forEach(preloadImage);
      })
      .catch((error) => {
        console.error("Error preloading images:", error);
        setImagesPreloaded(true);
      });

    const timeout = setTimeout(() => {
      if (!imagesPreloaded) {
        setImagesPreloaded(true);
        console.warn("Forced image preloading timeout");
      }
    }, 3000);

    return () => clearTimeout(timeout);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (session && session.user.email) {
      const checkConsent = async () => {
        const { data: profiles, error } = await supabase
          .from("profiles")
          .select("*")
          .eq("email", session.user.email);
        if (error) {
          console.error("Error checking consent:", error);
          return;
        }
        if (profiles?.length === 0) {
          setOpenAgreement(true);
        }
      };

      checkConsent();
    }
  }, [session, navigate]);

  // Loading screen while preloading images
  if (!imagesPreloaded) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center bg-[#151e19] z-50">
        <div className="text-white text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-white mx-auto mb-6"></div>
          <p className="text-xl mb-2">Loading site</p>
          <p>{loadProgress}%</p>
        </div>
      </div>
    );
  }

  // mobile version
  if (isMobile) {
    return (
      <div className="w-full overflow-x-hidden bg-[#0f1613] text-white">
        <Navbar />

        <section
          className="relative flex flex-col justify-end min-h-screen bg-bottom bg-cover"
          style={{ backgroundImage: `url(${bg1})` }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />

          <div className="relative z-10 px-5 pb-24 space-y-3">
            <h1 className="text-4xl font-extrabold leading-snug">
              Streamline Your&nbsp;Job&nbsp;Hunt
            </h1>
            <p className="text-lg">
              Effortlessly organize and track your applications
            </p>
          </div>
        </section>

        <section className="py-16 px-5 space-y-8 bg-[#151e19]">
          <h2 className="text-3xl font-bold">Powerful Dashboard</h2>

          <div className="rounded-xl shadow-xl overflow-hidden">
            <OptimizedVideo
              src={dashboardVideo}
              aspectRatio="16/9"
              maxHeight="280px"
              className="w-full"
            />
          </div>

          <p className="text-base leading-relaxed">
            Track application statuses, upcoming interviews, follow-up tasks,
            and get valuable insights on your job search performance.
          </p>
        </section>

        <section className="py-12 bg-center bg-repeat">
          <Suspense fallback={<LoadingSpinner />}>
            <LogoCarousel />
          </Suspense>
        </section>

        <section className="py-16 px-5 space-y-8 bg-[#151e19]">
          <h2 className="text-3xl font-bold">AI-Powered Assistant</h2>

          <div className="w-full max-w-xs mx-auto rounded-xl shadow-xl overflow-hidden">
            <OptimizedVideo
              src={chatbotVideo}
              aspectRatio="9/16"
              maxHeight="360px"
              className="w-full"
            />
          </div>

          <p className="text-base leading-relaxed">
            Ask anything about your current job application status and get
            insights created just for you.
          </p>
        </section>

        <footer className="py-6 text-center text-sm text-gray-400">
          Brought to you by the students of Johns Hopkins University
        </footer>

        <AgreementDialog
          open={openAgreement}
          onClose={() => setOpenAgreement(false)}
        />
      </div>
    );
  }

  return (
    <div className="overflow-hidden">
      <Parallax
        ref={parallaxRef}
        pages={3.8}
        style={{ top: "0", left: "0", height: "100vh", width: "100vw" }}
        className="animation"
      >
        <ParallaxLayer offset={0} speed={0.25} factor={1.1}>
          <LazyBackgroundImage
            src={bg1}
            className="animation_layer parallax bg-center bg-no-repeat w-full h-screen"
            style={{
              backgroundSize: "cover",
              backgroundPosition: "bottom center",
              height: "130vh",
            }}
          />
        </ParallaxLayer>

        <ParallaxLayer offset={0} speed={-0.1} factor={1.1}>
          <LazyBackgroundImage
            src={bg2}
            className="animation_layer parallax bg-center bg-no-repeat w-full h-screen"
            style={{
              backgroundSize: "cover",
              backgroundPosition: "bottom center",
              height: "130vh",
            }}
          />
        </ParallaxLayer>

        <ParallaxLayer offset={0} speed={0.4} factor={1}>
          <div className="flex flex-col items-end justify-start h-screen text-[#151e19] px-6 pt-50 pr-12">
            <h1 className="text-6xl md:text-6xl font-bold text-right mb-4 leading-tight">
              Streamline Your Job Hunt
            </h1>
            <p className="text-xl md:text-2xl text-right">
              Effortlessly organize and track your applications
            </p>
          </div>
        </ParallaxLayer>

        <ParallaxLayer offset={0} speed={0.25} factor={1.1}>
          <LazyBackgroundImage
            src={bg3}
            className="animation_layer parallax bg-center bg-no-repeat w-full h-screen"
            style={{
              backgroundSize: "cover",
              backgroundPosition: "bottom center",
              height: "130vh",
            }}
          />
        </ParallaxLayer>

        <ParallaxLayer offset={0} speed={0.2} factor={1.3}>
          <LazyBackgroundImage
            src={bg4}
            className="animation_layer parallax bg-center bg-no-repeat w-full h-screen"
            style={{
              backgroundSize: "cover",
              backgroundPosition: "bottom center",
              height: "130vh",
            }}
          />
        </ParallaxLayer>

        <ParallaxLayer offset={0} speed={0} sticky={{ start: 0, end: 3 }}>
          <Navbar />
        </ParallaxLayer>

        {/* dashboard example  */}
        <ParallaxLayer
          offset={1}
          speed={0.2}
          factor={1.3}
          style={{
            zIndex: 10,
            backgroundColor: "#151e19",
          }}
        >
          <div className="container mx-auto py-20 px-4 md:px-6">
            <div className="flex flex-col md:flex-row items-center md:items-start gap-12">
              <div className="w-full md:w-1/2 text-white">
                <h2 className="text-4xl md:text-5xl font-bold mb-8 leading-tight">
                  Powerful Dashboard for Your Job Search
                </h2>
                <p className="text-lg mb-6">
                  Our comprehensive job tracking platform helps you stay
                  organized throughout your job search process. Keep all your
                  applications in one place, track your progress, and never miss
                  an opportunity.
                </p>
                <p className="text-lg">
                  Track application statuses, upcoming interviews, follow-up
                  tasks, and get valuable insights on your job search
                  performance.
                </p>
              </div>

              <div className="w-full md:w-1/2 flex items-center justify-center">
                <OptimizedVideo
                  src={dashboardVideo}
                  maxHeight="500px"
                  aspectRatio="16/9"
                  objectFit="contain"
                />
              </div>
            </div>
          </div>
        </ParallaxLayer>

        <ParallaxLayer
          offset={2}
          speed={0.2}
          factor={0.5}
          style={{
            zIndex: 10,
            backgroundColor: "#151e19",
          }}
        />
        {/* carousel */}
        <ParallaxLayer
          offset={2}
          speed={0.2}
          factor={0.3}
          style={{
            zIndex: 10,
          }}
        >
          <Suspense fallback={<LoadingSpinner />}>
            <LogoCarousel />
          </Suspense>
        </ParallaxLayer>

        {/* chatbot example */}
        <ParallaxLayer
          offset={2.5}
          speed={0.2}
          factor={1.7}
          style={{
            zIndex: 10,
            backgroundColor: "#151e19",
          }}
        >
          <div className="container mx-auto py-20 px-4 md:px-6">
            <div className="flex flex-col md:flex-row items-center md:items-start gap-12">
              <div className="w-full md:w-1/2 flex items-center justify-center">
                <div className="w-full max-w-sm mx-auto">
                  {" "}
                  <OptimizedVideo
                    src={chatbotVideo}
                    maxHeight="500px"
                    aspectRatio="9/16"
                    objectFit="contain"
                  />
                </div>
              </div>
              <div className="w-full md:w-1/2 text-white">
                <h2 className="text-4xl md:text-5xl font-bold mb-8 leading-tight">
                  AI-Powered Career Assistant
                </h2>
                <p className="text-lg mb-6">
                  Get personalized guidance with our intelligent chatbot. Our AI
                  assistant helps you optimize your job search strategy with
                  tailored advice based on your career goals and industry
                  trends.
                </p>
                <p className="text-lg">
                  Ask anything about your current job application status and get
                  insights created just for you.
                </p>
              </div>
            </div>
          </div>

          <footer className="container mx-auto py-6 px-4 md:px-6 mt-4 relative z-20">
            <div className="flex flex-col md:flex-row items-center justify-center">
              <div className="mt-2 md:mt-0">
                <p className="text-sm text-gray-400">
                  Brought to you by the students of the Johns Hopkins University
                </p>
              </div>
            </div>
          </footer>
        </ParallaxLayer>
      </Parallax>

      <AgreementDialog
        open={openAgreement}
        onClose={() => setOpenAgreement(false)}
      />
    </div>
  );
};

export default Home;
