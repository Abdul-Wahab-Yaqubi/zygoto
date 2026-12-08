
/**
 * Draws a button on the given canvas
 * @param {CanvasRenderingContext2D} con the context of the canvas the button should be drawn on
 * @param {number} x the x coordinate of the center of the button
 * @param {number} y the y coordinate of the center of the button
 * @param {number} height the height of the button
 * @param {string} color the background color of the button
 * @param {string} shadowColor the shadow color of the button
 * @param {string} text the text to display on the button
 * @param {string} [textColor] the text color of the button
 * @return {number[]} an array containing the dimensions of the button: [x, y, width, height]
 */
function drawButton(con, x, y, height, color, shadowColor, text, textColor = 'rgba(255, 248, 239, 1)', icon = null) {
  con.font = `600 ${Math.ceil(height * 0.56)}px 'Fredoka'`;
  con.textBaseline = 'middle';
  const textWidth = text ? con.measureText(text).width : 0;
  const iconSize = icon ? height * 0.46 : 0;
  const iconGap = icon && text ? height * 0.22 : 0;
  const width = text ? textWidth + iconSize + iconGap + height * 0.84 : height * 1.25;
  const left = x - width / 2;
  const shadowOffset = 5;
  const radius = height * 0.28;

  con.fillStyle = shadowColor;
  con.beginPath();
  con.roundRect(left, y - height / 2 + shadowOffset, width, height, radius);
  con.fill();

  con.fillStyle = color;
  con.beginPath();
  con.roundRect(left, y - height / 2, width, height, radius);
  con.fill();

  con.fillStyle = textColor;
  if (icon) {
    const iconX = text ? left + height * 0.42 + iconSize / 2 : x;
    drawLucideIcon(con, icon, iconX, y, iconSize, textColor);
  }
  if (text) {
    con.textAlign = icon ? 'left' : 'center';
    con.fillText(text, icon ? left + height * 0.42 + iconSize + iconGap : x, y);
  }

  return [left, y - height / 2, width, height];
}
