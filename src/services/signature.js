export default class SignaturePad {
  static async open(options = {}) {
    return new Promise((resolve) => {
      const settings = {
        title: options.title || "Add Signature",
        description: options.description || "Sign below",
        penColor: options.penColor || "#000000",
        background: options.background || "#ffffff",
        format: options.format || "image/png",
      };

      const root = document.createElement("div");

      root.innerHTML = `
                <div class="x-signature-overlay">
                    <div class="x-signature-modal">
                        <div class="x-signature-header">
                            <div>
                                <h3>${settings.title}</h3>
                                <p>${settings.description}</p>
                            </div>
                            <button data-action="cancel">×</button>
                        </div>

                        <canvas class="x-signature-canvas"></canvas>

                        <div class="x-signature-footer">
                            <button data-action="clear">Clear</button>
                            <div>
                                <button data-action="cancel">Cancel</button>
                                <button data-action="save">Save Signature</button>
                            </div>
                        </div>
                    </div>
                </div>
            `;

      const style = document.createElement("style");

      style.textContent = `
                .x-signature-overlay {
                    position: fixed;
                    inset: 0;
                    z-index: 999999;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 16px;
                    background: rgba(0,0,0,.65);
                    backdrop-filter: blur(8px);
                }

                .x-signature-modal {
                    width: min(650px, 100%);
                    padding: 20px;
                    background: #fff;
                    border-radius: 16px;
                    color: #111;
                    box-shadow: 0 20px 80px #0005;
                }

                .x-signature-header,
                .x-signature-footer {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 12px;
                }

                .x-signature-header p {
                    color: #777;
                    font-size: 13px;
                }

                .x-signature-canvas {
                    display: block;
                    width: 100%;
                    height: 240px;
                    margin: 20px 0;
                    border: 1px solid #ddd;
                    border-radius: 8px;
                    background: ${settings.background};
                    touch-action: none;
                    cursor: crosshair;
                }

                .x-signature-modal button {
                    padding: 10px 16px;
                    border: 0;
                    border-radius: 7px;
                    cursor: pointer;
                }

                .x-signature-modal [data-action="save"] {
                    color: white;
                    background: #0891b2;
                }

                .x-signature-modal [data-action="cancel"] {
                    background: #eee;
                }
            `;

      document.head.appendChild(style);
      document.body.appendChild(root);

      const canvas = root.querySelector("canvas");
      const ctx = canvas.getContext("2d");

      let drawing = false;
      let hasSignature = false;
      let lastPoint = null;
      let completed = false;

      const resize = () => {
        const rect = canvas.getBoundingClientRect();
        const ratio = window.devicePixelRatio || 1;

        const image = document.createElement("canvas");
        image.width = canvas.width;
        image.height = canvas.height;
        image.getContext("2d").drawImage(canvas, 0, 0);

        canvas.width = rect.width * ratio;
        canvas.height = rect.height * ratio;

        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.fillStyle = settings.background;
        ctx.fillRect(0, 0, rect.width, rect.height);

        if (image.width && image.height) {
          ctx.drawImage(image, 0, 0, image.width / ratio, image.height / ratio);
        }
      };

      const point = (event) => {
        const rect = canvas.getBoundingClientRect();

        return {
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
        };
      };

      const start = (event) => {
        event.preventDefault();

        drawing = true;
        hasSignature = true;
        lastPoint = point(event);

        canvas.setPointerCapture(event.pointerId);

        ctx.beginPath();
        ctx.moveTo(lastPoint.x, lastPoint.y);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = settings.penColor;
      };

      const move = (event) => {
        if (!drawing) return;

        const current = point(event);

        ctx.beginPath();
        ctx.moveTo(lastPoint.x, lastPoint.y);
        ctx.lineTo(current.x, current.y);
        ctx.stroke();

        lastPoint = current;
      };

      const stop = () => {
        drawing = false;
        lastPoint = null;
      };

      const cleanup = (value) => {
        if (completed) return;
        completed = true;

        window.removeEventListener("resize", resize);
        root.remove();
        style.remove();

        resolve(value);
      };

      canvas.addEventListener("pointerdown", start);
      canvas.addEventListener("pointermove", move);
      canvas.addEventListener("pointerup", stop);
      canvas.addEventListener("pointercancel", stop);
      canvas.addEventListener("lostpointercapture", stop);

      root
        .querySelector('[data-action="clear"]')
        .addEventListener("click", () => {
          const rect = canvas.getBoundingClientRect();

          ctx.clearRect(0, 0, rect.width, rect.height);
          ctx.fillStyle = settings.background;
          ctx.fillRect(0, 0, rect.width, rect.height);

          hasSignature = false;
        });

      root.querySelectorAll('[data-action="cancel"]').forEach((button) => {
        button.addEventListener("click", () => cleanup(null));
      });

      root
        .querySelector('[data-action="save"]')
        .addEventListener("click", () => {
          if (!hasSignature) return;

          canvas.toBlob((blob) => {
            cleanup(blob);
          }, settings.format);
          //   canvas.toBlob((blob) => {
          //     if (!blob) return;

          //     const url = URL.createObjectURL(blob);

          //     cleanup(url);
          //   }, settings.format);

          //   canvas.toBlob((blob) => {
          //     if (!(blob instanceof Blob)) {
          //       console.error("Signature generation failed:", blob);
          //       return;
          //     }

          //     const url = URL.createObjectURL(blob);

          //     cleanup(url);
          //   }, settings.format);
        });

      root
        .querySelector(".x-signature-overlay")
        .addEventListener("click", (event) => {
          if (event.target === event.currentTarget) {
            cleanup(null);
          }
        });

      window.addEventListener("resize", resize);
      resize();
    });
  }
}
