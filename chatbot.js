(function () {
    /**
     * Initialize the chatbot UI.
     *
     * @param {Object} options
     * @param {string} options.containerId - ID of the container div.
     * @param {string} options.apiBaseUrl - Base URL of the backend (e.g., http://localhost:5000).
     * @param {string} [options.askEndpoint="/api/ask"] - Path for the ask endpoint.
     * @param {string} [options.title="AI Chatbot"] - Title shown in header.
     * @param {string} [options.jurisdictionElementId] - ID of <select> for jurisdiction.
     * @param {string} [options.useVectorElementId] - ID of checkbox for `useVector`.
     * @param {string} [options.useSemanticElementId] - ID of checkbox for `useSemantic`.
     */
    function initChatbot(options) {
      const {
        containerId,
        apiBaseUrl,
        askEndpoint = "/api/ask",
        title = "AI Chatbot",
        jurisdictionElementId,
        useVectorElementId,
        useSemanticElementId
      } = options || {};
  
      if (!containerId) {
        console.error("chatbot.js: containerId is required.");
        return;
      }
      if (!apiBaseUrl) {
        console.error("chatbot.js: apiBaseUrl is required.");
        return;
      }
  
      const container = document.getElementById(containerId);
      if (!container) {
        console.error(`chatbot.js: container with id "${containerId}" not found.`);
        return;
      }
  
      const jurisdictionSelect = jurisdictionElementId
        ? document.getElementById(jurisdictionElementId)
        : null;
  
      const useVectorCheckbox = useVectorElementId
        ? document.getElementById(useVectorElementId)
        : null;
  
      const useSemanticCheckbox = useSemanticElementId
        ? document.getElementById(useSemanticElementId)
        : null;
  
      // --- Build DOM structure ---
      container.innerHTML = "";
      const root = document.createElement("div");
      root.className = "chat-root";
  
      const header = document.createElement("div");
      header.className = "chat-header";
  
      const hTitle = document.createElement("div");
      hTitle.className = "chat-title";
      hTitle.textContent = title;
  
      const status = document.createElement("div");
      status.className = "chat-status";
      status.textContent = "Ready";
  
      header.appendChild(hTitle);
      header.appendChild(status);
  
      const messagesEl = document.createElement("div");
      messagesEl.className = "chat-messages";
  
      const inputRow = document.createElement("div");
      inputRow.className = "chat-input-row";
  
      const typingIndicator = document.createElement("div");
      typingIndicator.className = "chat-typing-indicator";
      typingIndicator.textContent = "AI is thinking...";
  
      const inputMain = document.createElement("div");
      inputMain.className = "chat-input-main";
  
      const textarea = document.createElement("textarea");
      textarea.className = "chat-textarea";
      textarea.placeholder = "Ask a question about the indexed documents...";
      textarea.rows = 3;
  
      const sendButton = document.createElement("button");
      sendButton.className = "chat-send-button";
      sendButton.textContent = "Send";
  
      inputMain.appendChild(textarea);
      inputMain.appendChild(sendButton);
  
      const footer = document.createElement("div");
      footer.className = "chat-footer";
      footer.textContent =
        "Backend: POST " + askEndpoint + " (Azure AI Search + Azure OpenAI)";
  
      inputRow.appendChild(typingIndicator);
      inputRow.appendChild(inputMain);
      inputRow.appendChild(footer);
  
      root.appendChild(header);
      root.appendChild(messagesEl);
      root.appendChild(inputRow);
  
      container.appendChild(root);
  
      // --- State ---
      let isSending = false;
  
      function setSending(sending) {
        isSending = sending;
        sendButton.disabled = sending;
        textarea.disabled = sending;
        typingIndicator.classList.toggle("visible", sending);
        status.textContent = sending ? "Calling /api/ask..." : "Ready";
      }
  
      function scrollToBottom() {
        messagesEl.scrollTop = messagesEl.scrollHeight;
      }
  
      function addMessageBubble(role, text, references) {
        const row = document.createElement("div");
        row.className = "chat-message-row " + (role === "user" ? "user" : "bot");
  
        const bubble = document.createElement("div");
        bubble.className = "chat-bubble " + (role === "user" ? "user" : "bot");
  
        const textEl = document.createElement("div");
        textEl.textContent = text || "";
        bubble.appendChild(textEl);
  
        // If bot and references are present, render them
        if (role === "bot" && Array.isArray(references) && references.length > 0) {
          const refsEl = document.createElement("div");
          refsEl.className = "chat-references";
  
          const heading = document.createElement("div");
          heading.textContent = "References:";
          refsEl.appendChild(heading);
  
          references.forEach((ref) => {
            const item = document.createElement("div");
            item.className = "chat-reference-item";
  
            const titleSpan = document.createElement("span");
            titleSpan.className = "chat-reference-title";
            titleSpan.textContent = ref.title || ref.id || "Untitled";
  
            const metaSpan = document.createElement("span");
            metaSpan.className = "chat-reference-meta";
  
            const parts = [];
            if (ref.jurisdiction) parts.push(ref.jurisdiction);
            if (ref.source) parts.push(ref.source);
            if (typeof ref.relevance_score === "number") {
              parts.push("score " + ref.relevance_score.toFixed(2));
            }
  
            metaSpan.textContent = parts.join(" • ");
  
            item.appendChild(titleSpan);
            if (ref.url) {
              const link = document.createElement("a");
              link.href = ref.url;
              link.target = "_blank";
              link.rel = "noopener noreferrer";
              link.textContent = " (Open)";
              item.appendChild(link);
            }
            item.appendChild(document.createElement("br"));
            item.appendChild(metaSpan);
  
            refsEl.appendChild(item);
          });
  
          bubble.appendChild(refsEl);
        }
  
        row.appendChild(bubble);
        messagesEl.appendChild(row);
        scrollToBottom();
      }
  
      async function sendQuestion() {
        const question = textarea.value.trim();
        if (!question || isSending) return;
  
        // Add user message
        addMessageBubble("user", question);
        textarea.value = "";
  
        const body = {
          question: question
        };
  
        if (useVectorCheckbox) {
          body.useVector = !!useVectorCheckbox.checked;
        }
  
        if (useSemanticCheckbox) {
          body.useSemantic = !!useSemanticCheckbox.checked;
        }
  
        if (jurisdictionSelect && jurisdictionSelect.value) {
          body.jurisdiction = jurisdictionSelect.value;
        }
  
        const url = apiBaseUrl.replace(/\/+$/, "") + askEndpoint;
  
        setSending(true);
  
        try {
          const response = await fetch(url, {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify(body)
          });
  
          const text = await response.text();
          let data;
          try {
            data = JSON.parse(text);
          } catch (e) {
            throw new Error("Invalid JSON response: " + text);
          }
  
          if (!response.ok) {
            const errMsg =
              (data && data.error) ||
              `Request failed with status ${response.status}`;
            addMessageBubble(
              "bot",
              "Error from server: " + errMsg
            );
          } else {
            // Expected shape from /api/ask:
            // {
            //   "answer": "string",
            //   "question": "string",
            //   "references": [...],
            //   "search_info": { ... }
            // }
            const answer =
              (data && typeof data.answer === "string"
                ? data.answer
                : "No answer field returned from API.");
  
            const references = Array.isArray(data.references)
              ? data.references
              : [];
  
            addMessageBubble("bot", answer, references);
          }
        } catch (err) {
          console.error("Error calling /api/ask:", err);
          addMessageBubble(
            "bot",
            "An error occurred while contacting the backend: " +
              (err.message || String(err))
          );
        } finally {
          setSending(false);
        }
      }
  
      // Event wiring
      sendButton.addEventListener("click", sendQuestion);
  
      textarea.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          sendQuestion();
        }
      });
    }
  
    // Expose globally
    window.initChatbot = initChatbot;
  })();
