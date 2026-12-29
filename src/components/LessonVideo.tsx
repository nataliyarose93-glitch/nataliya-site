import type { Lesson } from '../data/course'
import { LessonArt } from './lessonArt'

/** The box keeps 16:9 in both states, so adding a video later moves nothing. */
export function LessonVideo({ lesson }: { lesson: Lesson }) {
  const { video, title } = lesson
  if (video) {
    return (
      <div className="lesson-video">
        <video controls playsInline preload="none" poster={video.poster} aria-label={`${title} 讲解视频`}>
          <source src={video.src} />
          <track kind="captions" srcLang="zh-CN" label="中文字幕" src={video.captions} default />
        </video>
      </div>
    )
  }
  return (
    <div className="lesson-video is-pending">
      <LessonArt lesson={lesson} className="lesson-video-art" />
      <p>
        <strong>视频制作中</strong>
        <span>做好后会放在这里</span>
      </p>
    </div>
  )
}
