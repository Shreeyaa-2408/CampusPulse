import { useState, useEffect } from "react";
import "./Community.css";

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
  const [mediaType, setMediaType] = useState("");
  const [showProfile, setShowProfile] = useState(false);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [aboutDraft, setAboutDraft] = useState("");
  const [aboutSaving, setAboutSaving] = useState(false);
  const [deletingPostId, setDeletingPostId] = useState(null);

  function handleImageSelect(event) {
    const file = event.target.files[0];

    if (!file) return;

    const isImage = ["image/jpeg", "image/png", "image/webp"].includes(
      file.type,
    );

    const isVideo = ["video/mp4", "video/webm", "video/quicktime"].includes(
      file.type,
    );

    if (!isImage && !isVideo) {
      alert("Please select a JPG, PNG, WEBP, MP4, WEBM or MOV file.");
      event.target.value = "";
      return;
    }

    const maxSize = isVideo ? 600 * 1024 * 1024 : 5 * 1024 * 1024;

    if (file.size > maxSize) {
      alert(
        isVideo
          ? "Video size must be below 600 MB."
          : "Image size must be below 5 MB.",
      );
      event.target.value = "";
      return;
    }

    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }

    setSelectedImage(file);
    setImagePreview(URL.createObjectURL(file));
    setMediaType(isVideo ? "video" : "image");
  }

  function formatPosts(data) {
    return data.map((post) => ({
      ...post,
      initials: post.name
        .split(" ")
        .map((part) => part[0])
        .slice(0, 2)
        .join("")
        .toUpperCase(),
      time: new Date(post.created_at).toLocaleString(),
    }));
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
        setPosts(formatPosts(data));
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
      alert("Write something or select a photo or video.");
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

      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }

      setSelectedImage(null);
      setImagePreview("");
      setMediaType("");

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
      setPosts(formatPosts(data));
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

  const handleSaveAbout = async () => {
    setAboutSaving(true);

    try {
      const response = await fetch("http://127.0.0.1:8000/students/me/about", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ about: aboutDraft }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not save About section.");
      }

      setProfile((previous) => ({
        ...previous,
        student: {
          ...previous.student,
          about: data.about,
        },
      }));

      alert("About section saved successfully!");
    } catch (error) {
      alert(error.message);
    } finally {
      setAboutSaving(false);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm("Are you sure you want to delete this post?")) {
      return;
    }

    setDeletingPostId(postId);

    try {
      const response = await fetch(
        `http://127.0.0.1:8000/community/posts/${postId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not delete post.");
      }

      setProfile((previous) => ({
        ...previous,
        posts: previous.posts.filter((post) => post.id !== postId),
      }));

      setPosts((previous) => previous.filter((post) => post.id !== postId));

      alert("Post deleted successfully!");
    } catch (error) {
      alert(error.message);
    } finally {
      setDeletingPostId(null);
    }
  };

  function isVideoFile(path) {
    return /\.(mp4|webm|mov)$/i.test(path || "");
  }
  async function handleMyProfile() {
    setShowProfile(true);
    setProfileLoading(true);

    try {
      const response = await fetch(
        "http://127.0.0.1:8000/students/me/profile",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to load your profile.");
      }

      setProfile(data);
      setAboutDraft(data.student.about || "");
    } catch (error) {
      alert(error.message);
      setShowProfile(false);
    } finally {
      setProfileLoading(false);
    }
  }

  return (
    <main className="community-page">
      {showProfile ? (
        <>
          <header className="community-navbar">
            <button type="button" className="community-logo" onClick={onBack}>
              Campus<span>Pulse</span>
            </button>

            <div className="community-nav-actions">
              <button
                type="button"
                className="community-nav-button"
                onClick={() => setShowProfile(false)}
              >
                ← Back to Community
              </button>
            </div>
          </header>

          <div className="my-profile-page">
            {profileLoading ? (
              <p>Loading your profile...</p>
            ) : profile ? (
              <>
                <div className="profile-top-section">
                  {/* LEFT: PERSONAL PROFILE CARD */}
                  <section className="my-profile-card">
                    <div className="profile-personal-info">
                      <div className="my-profile-avatar">
                        {profile.student.name
                          .split(" ")
                          .map((part) => part[0])
                          .slice(0, 2)
                          .join("")
                          .toUpperCase()}
                      </div>

                      <h1>{profile.student.name}</h1>
                      <p>{profile.student.email}</p>
                      <p>College ID: {profile.student.student_id}</p>
                      <span>CampusPulse Student</span>
                    </div>
                  </section>

                  {/* RIGHT: ABOUT YOURSELF CARD */}
                  <div className="profile-about">
                    <h2>About Yourself</h2>

                    <textarea
                      value={aboutDraft}
                      onChange={(event) => setAboutDraft(event.target.value)}
                      maxLength={300}
                      rows={5}
                      placeholder="Tell your campus community a little about yourself..."
                    />

                    <div className="profile-about-footer">
                      <span>{aboutDraft.length}/300</span>

                      <button
                        type="button"
                        onClick={handleSaveAbout}
                        disabled={aboutSaving}
                      >
                        {aboutSaving ? "Saving..." : "Save About"}
                      </button>
                    </div>
                  </div>
                </div>

                {/* MY POSTS */}
                <section className="my-profile-posts">
                  <h2>My Posts</h2>

                  {profile.posts.length === 0 ? (
                    <p>You haven't shared any posts yet.</p>
                  ) : (
                    profile.posts.map((post) => (
                      <article className="community-post" key={post.id}>
                        <p className="post-content">{post.content}</p>

                        {post.image_path &&
                          (isVideoFile(post.image_path) ? (
                            <video
                              src={`http://127.0.0.1:8000${post.image_path}`}
                              controls
                              style={{
                                width: "100%",
                                maxHeight: "400px",
                              }}
                            />
                          ) : (
                            <img
                              src={`http://127.0.0.1:8000${post.image_path}`}
                              alt="My post"
                              style={{
                                width: "100%",
                                maxHeight: "400px",
                                objectFit: "contain",
                              }}
                            />
                          ))}

                        <span>
                          {new Date(post.created_at).toLocaleString()}
                        </span>

                        <button
                          type="button"
                          className="profile-post-delete"
                          onClick={() => handleDeletePost(post.id)}
                          disabled={deletingPostId === post.id}
                        >
                          {deletingPostId === post.id
                            ? "Deleting..."
                            : "Delete post"}
                        </button>
                      </article>
                    ))
                  )}
                </section>
              </>
            ) : (
              <p>Unable to display your profile.</p>
            )}
          </div>
        </>
      ) : (
        <>
          <header className="community-navbar">
            <button type="button" className="community-logo" onClick={onBack}>
              Campus<span>Pulse</span>
            </button>

            <div className="community-nav-actions">
              <button
                type="button"
                className="community-nav-button"
                onClick={handleMyProfile}
              >
                My Profile
              </button>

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
              <p>
                A little space for campus stories, ideas, and conversations.
              </p>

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

                  <label
                    htmlFor="community-photo"
                    className="photo-upload-button"
                  >
                    📷 Add Photo / Video
                  </label>

                  <input
                    id="community-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                    onChange={handleImageSelect}
                    hidden
                  />

                  {imagePreview && (
                    <div className="image-preview">
                      {mediaType === "video" ? (
                        <video
                          src={imagePreview}
                          controls
                          style={{
                            width: "100%",
                            maxHeight: "300px",
                            marginTop: "10px",
                            borderRadius: "12px",
                          }}
                        />
                      ) : (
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
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          URL.revokeObjectURL(imagePreview);
                          setSelectedImage(null);
                          setImagePreview("");
                          setMediaType("");
                          document.getElementById("community-photo").value = "";
                        }}
                      >
                        Remove {mediaType}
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

                  {post.image_path &&
                    (isVideoFile(post.image_path) ? (
                      <video
                        src={`http://127.0.0.1:8000${post.image_path}`}
                        controls
                        preload="metadata"
                        style={{
                          width: "100%",
                          maxHeight: "400px",
                          borderRadius: "12px",
                          marginTop: "12px",
                          background: "#000",
                        }}
                      />
                    ) : (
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
                    ))}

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

            <aside className="community-right-sidebar">
              <div className="right-sidebar-card">
                <p className="community-eyebrow">CAMPUSPULSE</p>
                <h3>Your campus, your community.</h3>
                <p>
                  A place to share ideas, celebrate little moments, and stay
                  connected with fellow students.
                </p>
                <div className="community-motto">
                  <span>✳</span>
                  <strong>Share. Connect. Belong.</strong>
                </div>
              </div>

              <div className="right-sidebar-card">
                <p className="community-eyebrow">COMMUNITY SPIRIT</p>
                <h3>Make campus memorable.</h3>
                <p>Every conversation starts with someone sharing something.</p>
                <div className="sidebar-decoration">
                  <span>🌿</span>
                  <span>💬</span>
                  <span>✨</span>
                </div>
              </div>

              <p className="right-sidebar-footer">
                CampusPulse · Student Community
              </p>
            </aside>
          </div>
        </>
      )}
    </main>
  );
}

export default Community;
