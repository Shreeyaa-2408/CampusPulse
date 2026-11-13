import { useState, useEffect } from "react";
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

function Community({
  onBack,
  onQuestionnaire,
  onCanteenDashboard,
  student,
  token,
}) {
  const [posts, setPosts] = useState([]);
  const [newPost, setNewPost] = useState("");
  const [commentDrafts, setCommentDrafts] = useState({});
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState("");

  function handleImageSelect(event) {
    const file = event.target.files[0];

    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      alert("Please select a JPG, PNG or WEBP image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Image size must be below 5 MB.");
      return;
    }

    setSelectedImage(file);
    setImagePreview(URL.createObjectURL(file));
  }

  useEffect(() => {
    async function fetchPosts() {
      try {
        const response = await fetch("http://127.0.0.1:8000/community/posts", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error("Unable to load community posts.");
        }

        const data = await response.json();

        const formattedPosts = data.map((post) => ({
          ...post,
          initials: post.name
            .split(" ")
            .map((part) => part[0])
            .slice(0, 2)
            .join("")
            .toUpperCase(),
          time: new Date(post.created_at).toLocaleString(),
        }));

        setPosts(formattedPosts);
      } catch (error) {
        console.error("Feed error:", error);
        alert(error.message);
      }
    }

    if (token) {
      fetchPosts();
    }
  }, [token]);

  async function handleCreatePost(event) {
    event.preventDefault();

    if (!newPost.trim() && !selectedImage) {
      alert("Write something or select a photo.");
      return;
    }

    try {
      let response;

      if (selectedImage) {
        const formData = new FormData();

        formData.append("content", newPost.trim());
        formData.append("image", selectedImage);

        response = await fetch("http://127.0.0.1:8000/community/posts/photo", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        });
      } else {
        response = await fetch("http://127.0.0.1:8000/community/posts", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            content: newPost.trim(),
          }),
        });
      }

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Unable to create post.");
      }

      setNewPost("");
      setSelectedImage(null);
      setImagePreview("");

      const feedResponse = await fetch(
        "http://127.0.0.1:8000/community/posts",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (!feedResponse.ok) {
        throw new Error("Post saved, but unable to refresh feed.");
      }

      const data = await feedResponse.json();

      setPosts(
        data.map((post) => ({
          ...post,
          initials: post.name
            .split(" ")
            .map((part) => part[0])
            .slice(0, 2)
            .join("")
            .toUpperCase(),
          time: new Date(post.created_at).toLocaleString(),
        })),
      );
    } catch (error) {
      alert(error.message);
    }
  }

  async function handleLike(postId) {
    try {
      const response = await fetch(
        `http://127.0.0.1:8000/community/posts/${postId}/like`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Unable to update like.");
      }

      setPosts((currentPosts) =>
        currentPosts.map((post) =>
          post.id === postId
            ? {
                ...post,
                liked: result.liked,
                likes: result.likes,
              }
            : post,
        ),
      );
    } catch (error) {
      alert(error.message);
    }
  }

  async function handleAddComment(event, postId) {
    event.preventDefault();

    const commentText = (commentDrafts[postId] || "").trim();

    if (!commentText) return;

    try {
      const response = await fetch(
        `http://127.0.0.1:8000/community/posts/${postId}/comments`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            content: commentText,
          }),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Unable to add comment.");
      }

      setPosts((currentPosts) =>
        currentPosts.map((post) =>
          post.id === postId
            ? {
                ...post,
                comments: [...post.comments, result.comment],
              }
            : post,
        ),
      );

      setCommentDrafts((currentDrafts) => ({
        ...currentDrafts,
        [postId]: "",
      }));
    } catch (error) {
      alert(error.message);
    }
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
              <label htmlFor="community-photo" className="photo-upload-button">
                📷 Add Photo
              </label>

              <input
                id="community-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageSelect}
                hidden
              />
              {imagePreview && (
                <div className="image-preview">
                  <img
                    src={imagePreview}
                    alt="Selected photo preview"
                    style={{
                      width: "100%",
                      maxHeight: "250px",
                      objectFit: "contain",
                      marginTop: "10px",
                    }}
                  />

                  <button
                    type="button"
                    onClick={() => {
                      URL.revokeObjectURL(imagePreview);
                      setSelectedImage(null);
                      setImagePreview("");
                    }}
                  >
                    Remove photo
                  </button>
                </div>
              )}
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
              {post.image_path && (
                <img
                  src={`http://127.0.0.1:8000${post.image_path}`}
                  alt="Community post"
                  style={{
                    width: "100%",
                    maxHeight: "400px",
                    objectFit: "contain",
                    borderRadius: "12px",
                    marginTop: "12px",
                  }}
                />
              )}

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
