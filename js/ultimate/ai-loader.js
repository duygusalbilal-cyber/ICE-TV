(() => {
    const button = document.createElement("button");
    button.textContent = "AI Süper Çözünürlük";

    button.onclick = () => {
        const video = document.getElementById("video");

        if (!video || video.readyState < 2 || video.paused) {
            alert("Önce bir kanal aç ve yayının başlamasını bekle.");
            return;
        }

        button.disabled = true;

        const script = document.createElement("script");
        script.src = "js/ultimate/ai-super-resolution.js?v=54";

        script.onload = () => {
            button.remove();
        };

        script.onerror = () => {
            script.remove();
            button.disabled = false;
            alert("AI motoru yüklenemedi.");
        };

        document.body.appendChild(script);
    };

    // Yalnızca oynatıcı açıkken görünür; alt menünün üstünü kapatmaz
    const tools = document.querySelector(".player-tools");
    if (tools) tools.append(button);
})();
