import { useState } from "react";
import "./Community.css";

const starterPosts = [
  {
    id: 1,
    name: "Aarav Sharma",
    initials: "AS",
    time: "10 min ago",
    content:
      "Finally finished my project presentation! Anyone else preparing for the upcoming lab review?",
    likes: 12,
    liked: false,
    comments: [
      { id: 101, name: "Meera", text: "All the best! You've got this." },
    ],
  },
  {
    id: 2,
    name: "Meera Nair",
    initials: "MN",
    time: "35 min ago",
    content:
      "The weather is perfect for a break between classes. What are you all having at the canteen today? 🌿",
    likes: 8,
    liked: false,
    comments: [{ id: 102, name: "Rohan", text: "Definitely dosa today!" }],
  },
  {
    id: 3,
    name: "Rohan Kumar",
    initials: "RK",
    time: "1 hour ago",
    content:
      "Looking for teammates who are interested in AI and machine learning projects. Let's build something useful!",
    likes: 15,
    liked: false,
    comments: [],
  },
];

function Community({ onBack, onQuestionnaire, onCanteenDashboard }) {
  const [posts, setPosts] = useState(starterPosts);
  const [newPost, setNewPost] = useState("");
  const [commentDrafts, setCommentDrafts] = useState({});

  function handleCreatePost(event) {
    event.preventDefault();

    if (!newPost.trim()) {
      return;
    }

    const post = {
      id: Date.now(),
      name: "You",
      initials: "YO",
      time: "Just now",
      content: newPost.trim(),
      likes: 0,
      liked: false,
      comments: [],
    };

    setPosts((currentPosts) => [post, ...currentPosts]);
    setNewPost("");
  }

  function handleLike(postId) {
    setPosts((currentPosts) =>
      currentPosts.map((post) => {
        if (post.id !== postId) return post;

        return {
          ...post,
          liked: !post.liked,
          likes: post.likes + (post.liked ? -1 : 1),
        };
      }),
    );
  }

  function handleAddComment(event, postId) {
    event.preventDefault();

    const commentText = (commentDrafts[postId] || "").trim();
    if (!commentText) return;

    const comment = {
      id: Date.now(),
      name: "You",
      text: commentText,
    };

    setPosts((currentPosts) =>
      currentPosts.map((post) =>
        post.id === postId
          ? { ...post, comments: [...post.comments, comment] }
          : post,
      ),
    );

    setCommentDrafts((currentDrafts) => ({
      ...currentDrafts,
      [postId]: "",
    }));
  }

  return (
    <main className="community-page">
      <header className="community-navbar">
        <button type="button" className="community-logo" onClick={onBack}>
          Campus<span>Pulse</span>
        </button>

        <div className="community-nav-actions">
          <button
            type="button"
            className="community-nav-button"
            onClick={onQuestionnaire}
          >
            Daily check-in
          </button>
          <button
            type="button"
            className="community-nav-button"
            onClick={onBack}
          >
            Home
          </button>
          <button
            type="button"
            className="community-nav-button"
            onClick={onCanteenDashboard}
          >
            Canteen dashboard
          </button>
        </div>
      </header>

      <div className="community-layout">
        <aside className="community-sidebar">
          <p className="community-eyebrow">YOUR CAMPUS</p>
          <h2>Community</h2>
          <p>A little space for campus stories, ideas, and conversations.</p>

          <div className="sidebar-tip">
            <span>✳</span>
            <strong>Small moments matter.</strong>
            <p>Share something that might brighten someone's day.</p>
          </div>
        </aside>

        <section className="community-feed">
          <div className="feed-heading">
            <div>
              <p className="community-eyebrow">STUDENT SPACE</p>
              <h1>Campus feed</h1>
            </div>
            <span className="feed-status">● Live demo</span>
          </div>

          <form className="create-post-card" onSubmit={handleCreatePost}>
            <div className="post-avatar your-avatar">YO</div>

            <div className="create-post-content">
              <label htmlFor="new-post">What's happening on campus?</label>
              <textarea
                id="new-post"
                value={newPost}
                onChange={(event) => setNewPost(event.target.value)}
                placeholder="Share an update, an idea, or a campus moment..."
                rows={3}
                maxLength={500}
              />

              <div className="create-post-footer">
                <span>{newPost.length}/500</span>
                <button type="submit" className="community-primary-button">
                  Share post →
                </button>
              </div>
            </div>
          </form>

          {posts.map((post) => (
            <article className="community-post" key={post.id}>
              <div className="post-header">
                <div className="post-avatar">{post.initials}</div>
                <div className="post-author">
                  <strong>{post.name}</strong>
                  <span>{post.time}</span>
                </div>
                <span className="post-menu">•••</span>
              </div>

              <p className="post-content">{post.content}</p>

              <div className="post-actions">
                <button
                  type="button"
                  className={`post-action ${post.liked ? "is-liked" : ""}`}
                  onClick={() => handleLike(post.id)}
                  aria-pressed={post.liked}
                >
                  {post.liked ? "♥ Liked" : "♡ Like"} · {post.likes}
                </button>

                <span className="comment-count">
                  {post.comments.length}{" "}
                  {post.comments.length === 1 ? "comment" : "comments"}
                </span>
              </div>

              {post.comments.map((comment) => (
                <div className="post-comment" key={comment.id}>
                  <strong>{comment.name}</strong>
                  <span>{comment.text}</span>
                </div>
              ))}

              <form
                className="comment-form"
                onSubmit={(event) => handleAddComment(event, post.id)}
              >
                <input
                  type="text"
                  aria-label={`Comment on ${post.name}'s post`}
                  placeholder="Write a comment..."
                  value={commentDrafts[post.id] || ""}
                  maxLength={250}
                  onChange={(event) =>
                    setCommentDrafts((currentDrafts) => ({
                      ...currentDrafts,
                      [post.id]: event.target.value,
                    }))
                  }
                />
                <button type="submit">Reply</button>
              </form>
            </article>
          ))}

          <p className="community-disclaimer">
            Demo feed · Sample posts are included to help you test the
            interface.
          </p>
        </section>
      </div>
    </main>
  );
}

export default Community;
