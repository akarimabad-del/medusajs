import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { GraduationCap, Lock } from "@phosphor-icons/react";
import { api, dkk, mediaUrl } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";

export default function Courses() {
  const [courses, setCourses] = useState(null);

  useEffect(() => {
    api.get("/courses").then((r) => setCourses(r.data)).catch(() => setCourses([]));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-12 py-16" data-testid="courses-page">
      <p className="text-xs tracking-[0.2em] uppercase font-semibold text-primary mb-2">Læring</p>
      <h1 className="font-serif text-4xl sm:text-5xl tracking-tighter font-light mb-12">Kurser</h1>

      {courses === null ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="aspect-[4/3] w-full" />)}
        </div>
      ) : courses.length === 0 ? (
        <div className="text-center py-24" data-testid="no-courses-text">
          <GraduationCap weight="light" className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          <p className="font-serif text-2xl mb-2">Ingen kurser endnu</p>
          <p className="text-muted-foreground text-sm">Kom snart tilbage — vi arbejder på nyt indhold.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {courses.map((c, i) => (
            <motion.div key={c.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08, duration: 0.5 }}>
              <Link to={`/kursus/${c.slug}`} data-testid={`course-card-${c.slug}`} className="group block border border-border bg-card hover:-translate-y-1 hover:shadow-md transition-all duration-300">
                {c.image ? (
                  <img src={mediaUrl(c.image)} alt={c.title} className="w-full aspect-[16/9] object-cover" />
                ) : (
                  <div className="w-full aspect-[16/9] bg-muted flex items-center justify-center">
                    <GraduationCap weight="light" className="w-12 h-12 text-muted-foreground" />
                  </div>
                )}
                <div className="p-6">
                  <h2 className="font-serif text-2xl tracking-tight group-hover:underline underline-offset-4">{c.title}</h2>
                  {c.description && <p className="text-sm text-muted-foreground mt-2 line-clamp-2 leading-relaxed">{c.description}</p>}
                  <p className="mt-4 text-sm font-semibold flex items-center gap-2">
                    {c.price > 0 ? (
                      <>
                        <Lock weight="light" className="w-4 h-4" /> {dkk(c.price)}
                      </>
                    ) : (
                      <span className="text-green-700">Gratis</span>
                    )}
                  </p>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
