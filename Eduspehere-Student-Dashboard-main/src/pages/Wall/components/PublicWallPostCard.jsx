import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PUBLIC_WALL_CONTENT_LABELS } from "@/utils/public-wall";
import { CalendarDays, Image as ImageIcon, Pin, UserRound, UsersRound } from "lucide-react";
import PropTypes from "prop-types";

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const authorKindLabel = {
  PRINCIPAL: "Principal",
  SCHOOL_ADMIN: "School administrator",
  TEACHER: "Teacher",
};

const postTypeLabel = {
  SPARK_PICK: "Spark pick",
  ECHO_HIGHLIGHT: "Echo highlight",
  ASK_A_RESPONSE: "Ask-a response",
  ADMIN_POST: "School notice",
  TEACHER_POST: "Teacher post",
  PHOTO_GALLERY: "Photo gallery",
  ACHIEVEMENT: "Achievement",
};

const initials = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

const PublicWallPostCard = ({ post }) => (
  <article aria-labelledby={`wall-post-${post.id}`}>
    <Card className="h-full overflow-hidden border-slate-200 shadow-sm">
      {post.media.length ? (
        <div
          className={`grid overflow-hidden bg-slate-100 ${
            post.media.length === 1 ? "grid-cols-1" : "grid-cols-2"
          }`}
          aria-label={`${post.media.length} post image${post.media.length === 1 ? "" : "s"}`}
        >
          {post.media.map((media, index) => (
            <img
              key={`${media.url}-${index}`}
              src={media.url}
              alt={media.alt}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className={`h-52 w-full object-cover sm:h-60 ${
                post.media.length === 3 && index === 0 ? "col-span-2" : ""
              }`}
            />
          ))}
        </div>
      ) : null}
      <CardContent className="space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <Badge variant="secondary">
            {postTypeLabel[post.contentType] || PUBLIC_WALL_CONTENT_LABELS[post.contentType]}
          </Badge>
          {post.pinExpiry ? (
            <span className="flex items-center gap-1 text-xs font-medium text-amber-700">
              <Pin className="size-3.5" aria-hidden="true" /> Pinned until{" "}
              {dateFormatter.format(new Date(post.pinExpiry))}
            </span>
          ) : null}
        </div>

        <div>
          <h2 id={`wall-post-${post.id}`} className="text-xl font-semibold leading-7 text-slate-950">
            {post.title}
          </h2>
          {post.body ? (
            <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-700">
              {post.body}
            </p>
          ) : null}
        </div>

        {post.students.length ? (
          <section aria-label="Featured students" className="rounded-xl border bg-slate-50 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <UsersRound className="size-4" aria-hidden="true" /> Featured students
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              {post.students.map((student, index) => (
                <div
                  key={`${student.fullName}-${student.avatarUrl || index}`}
                  className="flex items-center gap-2 rounded-full border bg-white py-1 pl-1 pr-3"
                >
                  <Avatar className="size-7">
                    {student.avatarUrl ? (
                      <AvatarImage src={student.avatarUrl} alt="" referrerPolicy="no-referrer" />
                    ) : null}
                    <AvatarFallback className="text-[10px]">
                      {initials(student.fullName) || <UserRound className="size-3" aria-hidden="true" />}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-xs font-medium">{student.fullName}</span>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <footer className="flex flex-col gap-2 border-t pt-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-center gap-1.5">
            {post.author ? (
              <>
                <UserRound className="size-3.5" aria-hidden="true" />
                {post.author.fullName} · {authorKindLabel[post.author.kind]}
              </>
            ) : (
              <>
                <ImageIcon className="size-3.5" aria-hidden="true" /> School Wall
              </>
            )}
          </span>
          <time className="flex items-center gap-1.5" dateTime={post.publishedAt}>
            <CalendarDays className="size-3.5" aria-hidden="true" />
            {dateFormatter.format(new Date(post.publishedAt))}
          </time>
        </footer>
      </CardContent>
    </Card>
  </article>
);

PublicWallPostCard.propTypes = {
  post: PropTypes.shape({
    id: PropTypes.string.isRequired,
    contentType: PropTypes.oneOf([
      "SPARK_PICK",
      "ECHO_HIGHLIGHT",
      "ASK_A_RESPONSE",
      "ADMIN_POST",
      "TEACHER_POST",
      "PHOTO_GALLERY",
      "ACHIEVEMENT",
    ]).isRequired,
    title: PropTypes.string.isRequired,
    body: PropTypes.string,
    media: PropTypes.arrayOf(
      PropTypes.shape({
        url: PropTypes.string.isRequired,
        alt: PropTypes.string.isRequired,
      }),
    ).isRequired,
    publishedAt: PropTypes.string.isRequired,
    pinExpiry: PropTypes.string,
    author: PropTypes.shape({
      fullName: PropTypes.string.isRequired,
      kind: PropTypes.oneOf(["PRINCIPAL", "SCHOOL_ADMIN", "TEACHER"]).isRequired,
    }),
    students: PropTypes.arrayOf(
      PropTypes.shape({
        fullName: PropTypes.string.isRequired,
        avatarUrl: PropTypes.string,
      }),
    ).isRequired,
  }).isRequired,
};

export default PublicWallPostCard;
