async function sendMessage() {

    const message =
        document.getElementById("message").value;

    const response = await fetch(
        "/chat",
        {
            method: "POST",
            headers: {
                "Content-Type":
                "application/json"
            },
            body: JSON.stringify({
                message
            })
        }
    );

    const data = await response.json();

    const chat =
        document.getElementById("chat");

    chat.innerHTML = "";

    let text = "";

    const eventSource =
        new EventSource(
            `/chat/${data.conversationId}/stream`
        );

    eventSource.onmessage = (event) => {

        text += event.data + " ";

        chat.innerHTML = text;
    };

    eventSource.addEventListener(
        "end",
        () => {
            eventSource.close();
        }
    );
}